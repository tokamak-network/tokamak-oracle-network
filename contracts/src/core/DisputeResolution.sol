// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "../interfaces/IDisputeResolution.sol";
import "../interfaces/IStakingManager.sol";
import "../interfaces/IIdentityRegistry.sol";
import "../interfaces/IRewardPool.sol";
import "../libraries/JudgmentVerifier.sol";
import "../libraries/SlashingCalculator.sol";
import "./OracleRequestManager.sol";

/// @title DisputeResolution — Dispute and voting mechanism with slashing
contract DisputeResolution is IDisputeResolution, Ownable {
    using SafeERC20 for IERC20;

    IERC20 public immutable token;
    IStakingManager public immutable stakingManager;
    IIdentityRegistry public immutable identityRegistry;
    IRewardPool public immutable rewardPool;
    OracleRequestManager public immutable oracleRequestManager;

    uint256 public constant VOTING_PERIOD = 30 minutes;

    uint256 private _disputeCount;

    // disputeId → Dispute
    mapping(uint256 => Dispute) private _disputes;

    // requestId → disputeId (+ 1, 0 means no dispute)
    mapping(uint256 => uint256) private _requestToDispute;

    // disputeId → agentId → voted
    mapping(uint256 => mapping(uint256 => bool)) private _hasVoted;

    // disputeId → vote counts
    mapping(uint256 => uint256) private _votesForOriginal;
    mapping(uint256 => uint256) private _votesForChallenger;

    // disputeId → list of voters and their choices
    struct VoteRecord {
        uint256 agentId;
        bool support; // true = original, false = challenger
    }

    mapping(uint256 => VoteRecord[]) private _voteRecords;

    // Original submitter agentId for a dispute (stored at dissent time)
    mapping(uint256 => uint256) private _originalSubmitterAgentId;

    constructor(
        address _token,
        address _stakingManager,
        address _identityRegistry,
        address _rewardPool,
        address _oracleRequestManager
    ) Ownable(msg.sender) {
        token = IERC20(_token);
        stakingManager = IStakingManager(_stakingManager);
        identityRegistry = IIdentityRegistry(_identityRegistry);
        rewardPool = IRewardPool(_rewardPool);
        oracleRequestManager = OracleRequestManager(_oracleRequestManager);
    }

    /// @inheritdoc IDisputeResolution
    function submitDissent(
        uint256 requestId,
        bytes32 challengerResultHash,
        bytes calldata challengerResult,
        bytes calldata signature
    ) external {
        // Verify request is in Submitted status
        IOracleRequestManager.OracleRequest memory req = oracleRequestManager.getRequest(requestId);
        require(req.status == IOracleRequestManager.RequestStatus.Submitted, "not submitted");

        // Verify within dispute window
        (bytes32 originalResultHash,,uint256 submitterAgentId, uint256 disputeDeadline) =
            oracleRequestManager.getSubmittedResult(requestId);
        require(block.timestamp <= disputeDeadline, "dispute window closed");

        // No existing dispute for this request
        require(_requestToDispute[requestId] == 0, "dispute already exists");

        // Verify challenger is active agent
        uint256 challengerAgentId = identityRegistry.getAgentIdByAddress(msg.sender);
        require(stakingManager.isActive(challengerAgentId), "challenger not active");
        require(challengerAgentId != submitterAgentId, "cannot dispute own submission");

        // Verify challenger result conforms to request's response format
        // (prevents permanently stuck disputes if challenger wins with invalid format)
        _validateChallengerResult(req.responseFormat, challengerResult);

        // Verify challenger result differs from original
        require(challengerResultHash != originalResultHash, "challenger result same as original");

        // Verify challenger result hash
        bytes32 computedHash = JudgmentVerifier.computeResultHash(requestId, challengerResult);
        require(computedHash == challengerResultHash, "challenger result hash mismatch");

        // Verify dissent signature
        address signer = JudgmentVerifier.recoverDissentSigner(requestId, challengerResultHash, signature);
        require(signer == msg.sender, "invalid signature");

        // Create dispute
        uint256 disputeId = _disputeCount++;
        uint256 votingDeadline = block.timestamp + VOTING_PERIOD;

        _disputes[disputeId] = Dispute({
            disputeId: disputeId,
            requestId: requestId,
            challengerAgentId: challengerAgentId,
            originalResultHash: originalResultHash,
            challengerResultHash: challengerResultHash,
            challengerResult: challengerResult,
            disputeStartTime: block.timestamp,
            votingDeadline: votingDeadline,
            status: DisputeStatus.Active
        });

        _requestToDispute[requestId] = disputeId + 1; // 1-based
        _originalSubmitterAgentId[disputeId] = submitterAgentId;

        // Mark request as disputed
        oracleRequestManager.markDisputed(requestId);

        emit DissentSubmitted(
            disputeId, requestId, challengerAgentId, originalResultHash, challengerResultHash, votingDeadline
        );
    }

    /// @inheritdoc IDisputeResolution
    function vote(uint256 disputeId, bool support, bytes calldata signature) external {
        Dispute storage d = _disputes[disputeId];
        require(d.status == DisputeStatus.Active, "dispute not active");
        require(block.timestamp <= d.votingDeadline, "voting period ended");

        // Verify voter is active agent
        uint256 voterAgentId = identityRegistry.getAgentIdByAddress(msg.sender);
        require(stakingManager.isActive(voterAgentId), "voter not active");

        // Check not already voted
        require(!_hasVoted[disputeId][voterAgentId], "already voted");

        // Verify vote signature
        address signer = JudgmentVerifier.recoverVoteSigner(disputeId, support, signature);
        require(signer == msg.sender, "invalid signature");

        // Record vote
        _hasVoted[disputeId][voterAgentId] = true;
        _voteRecords[disputeId].push(VoteRecord({agentId: voterAgentId, support: support}));

        if (support) {
            _votesForOriginal[disputeId]++;
        } else {
            _votesForChallenger[disputeId]++;
        }

        emit VoteCast(disputeId, voterAgentId, support);
    }

    /// @inheritdoc IDisputeResolution
    function resolveDispute(uint256 disputeId) external {
        Dispute storage d = _disputes[disputeId];
        require(d.status == DisputeStatus.Active, "dispute not active");
        require(block.timestamp > d.votingDeadline, "voting not ended");

        uint256 forOriginal = _votesForOriginal[disputeId];
        uint256 forChallenger = _votesForChallenger[disputeId];

        if (forOriginal == 0 && forChallenger == 0) {
            // No votes — expire
            d.status = DisputeStatus.Expired;
            // Finalize with original result
            oracleRequestManager.markFinalized(d.requestId);
            emit DisputeResolved(disputeId, DisputeStatus.Expired, d.originalResultHash);
            return;
        }

        if (forOriginal == forChallenger) {
            // Tie — no slashing, finalize with original result
            d.status = DisputeStatus.OriginalWins;
            oracleRequestManager.markFinalized(d.requestId);
            emit DisputeResolved(disputeId, DisputeStatus.OriginalWins, d.originalResultHash);
        } else if (forOriginal > forChallenger) {
            // Original wins
            d.status = DisputeStatus.OriginalWins;
            _slashLosingside(disputeId, false); // slash challenger side
            oracleRequestManager.markFinalized(d.requestId);
            emit DisputeResolved(disputeId, DisputeStatus.OriginalWins, d.originalResultHash);
        } else {
            // Challenger wins
            d.status = DisputeStatus.ChallengerWins;
            _slashLosingside(disputeId, true); // slash original side
            oracleRequestManager.overrideResult(d.requestId, d.challengerResultHash, d.challengerResult);
            emit DisputeResolved(disputeId, DisputeStatus.ChallengerWins, d.challengerResultHash);
        }
    }

    /// @inheritdoc IDisputeResolution
    function getDispute(uint256 disputeId) external view returns (Dispute memory) {
        return _disputes[disputeId];
    }

    /// @inheritdoc IDisputeResolution
    function getVoteTally(uint256 disputeId)
        external
        view
        returns (uint256 forOriginal, uint256 forChallenger, uint256 totalEligibleVoters)
    {
        return (_votesForOriginal[disputeId], _votesForChallenger[disputeId], stakingManager.activeAgentCount());
    }

    /// @inheritdoc IDisputeResolution
    function disputeCount() external view returns (uint256) {
        return _disputeCount;
    }

    /// @inheritdoc IDisputeResolution
    function getDisputeByRequest(uint256 requestId) external view returns (uint256) {
        require(_requestToDispute[requestId] > 0, "no dispute for request");
        return _requestToDispute[requestId] - 1;
    }

    // --- Internal validation ---

    // Pre-computed keccak256 hashes for response format validation
    bytes32 private constant HASH_YES  = keccak256("YES");
    bytes32 private constant HASH_NO   = keccak256("NO");
    bytes32 private constant HASH_UP   = keccak256("UP");
    bytes32 private constant HASH_DOWN = keccak256("DOWN");

    /// @dev Validate that the challenger result conforms to the request's response format.
    ///      Prevents permanently stuck disputes when challenger wins with an invalid format.
    function _validateChallengerResult(IOracleRequestManager.ResponseFormat format, bytes memory result) internal pure {
        string memory decoded = abi.decode(result, (string));
        bytes32 h = keccak256(bytes(decoded));

        if (format == IOracleRequestManager.ResponseFormat.YesNo) {
            require(h == HASH_YES || h == HASH_NO, "challenger result must be YES or NO");
        } else if (format == IOracleRequestManager.ResponseFormat.UpDown) {
            require(h == HASH_UP || h == HASH_DOWN, "challenger result must be UP or DOWN");
        }
    }

    // --- Internal slashing ---

    function _slashLosingside(uint256 disputeId, bool slashOriginalSide) internal {
        Dispute storage d = _disputes[disputeId];

        // 1. Slash the losing result submitter (10%)
        uint256 losingSubmitterId;
        if (slashOriginalSide) {
            losingSubmitterId = _originalSubmitterAgentId[disputeId];
        } else {
            losingSubmitterId = d.challengerAgentId;
        }

        (uint256 stakedAmount,,) = stakingManager.getStake(losingSubmitterId);
        if (stakedAmount > 0) {
            uint256 slashAmount =
                SlashingCalculator.calculateSlashAmount(stakedAmount, SlashingCalculator.DISSENT_RESULT_RATE);
            if (slashAmount > 0) {
                stakingManager.slash(losingSubmitterId, slashAmount, "dissent_result");

                // Distribute: 50% to majority voters, 50% to treasury
                uint256 majorityShare =
                    SlashingCalculator.calculateShare(slashAmount, SlashingCalculator.DISSENT_RESULT_MAJORITY_SHARE);
                uint256 treasuryShare = slashAmount - majorityShare;

                _distributeMajorityReward(disputeId, majorityShare, !slashOriginalSide);
                _depositTreasury(treasuryShare, "slash_dissent_result");
            }
        }

        // 2. Slash losing-side voters (5%)
        VoteRecord[] storage votes = _voteRecords[disputeId];
        for (uint256 i = 0; i < votes.length; i++) {
            bool isLosingSide = slashOriginalSide ? votes[i].support : !votes[i].support;
            if (isLosingSide) {
                (uint256 voterStake,,) = stakingManager.getStake(votes[i].agentId);
                if (voterStake > 0) {
                    uint256 voteSlash =
                        SlashingCalculator.calculateSlashAmount(voterStake, SlashingCalculator.DISSENT_VOTE_RATE);
                    if (voteSlash > 0) {
                        stakingManager.slash(votes[i].agentId, voteSlash, "dissent_vote");
                        _depositTreasury(voteSlash, "slash_dissent_vote");
                    }
                }
            }
        }
    }

    function _distributeMajorityReward(uint256 disputeId, uint256 totalReward, bool originalIsWinner) internal {
        VoteRecord[] storage votes = _voteRecords[disputeId];

        // Count winning voters
        uint256 winnerCount = 0;
        for (uint256 i = 0; i < votes.length; i++) {
            if (originalIsWinner == votes[i].support) {
                winnerCount++;
            }
        }

        if (winnerCount == 0) return;

        uint256 perVoterReward = totalReward / winnerCount;
        if (perVoterReward == 0) return;

        uint256[] memory beneficiaries = new uint256[](winnerCount);
        uint256[] memory amounts = new uint256[](winnerCount);
        uint256 idx = 0;

        for (uint256 i = 0; i < votes.length; i++) {
            if (originalIsWinner == votes[i].support) {
                beneficiaries[idx] = votes[i].agentId;
                amounts[idx] = perVoterReward;
                idx++;
            }
        }

        // Actual distributed amount (may be less than totalReward due to integer division)
        uint256 distributedAmount = perVoterReward * winnerCount;
        uint256 dust = totalReward - distributedAmount;

        // Approve and deposit voter rewards
        token.approve(address(rewardPool), distributedAmount + dust);
        rewardPool.deposit(beneficiaries, amounts, "slash_dissent_majority_reward");

        // Send rounding dust to treasury instead of leaving it stuck
        if (dust > 0) {
            rewardPool.depositToTreasury(dust, "slash_dissent_majority_dust");
        }
    }

    function _depositTreasury(uint256 amount, string memory reason) internal {
        if (amount > 0) {
            token.approve(address(rewardPool), amount);
            rewardPool.depositToTreasury(amount, reason);
        }
    }
}
