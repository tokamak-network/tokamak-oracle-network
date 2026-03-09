// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "../interfaces/ILivenessMonitor.sol";
import "../interfaces/IStakingManager.sol";
import "../interfaces/IIdentityRegistry.sol";
import "../interfaces/IRewardPool.sol";
import "../libraries/SlashingCalculator.sol";

/// @title LivenessMonitor — Agent liveness monitoring and inactivity slashing
contract LivenessMonitor is ILivenessMonitor, Ownable {
    using SafeERC20 for IERC20;

    IERC20 public immutable token;
    IStakingManager public immutable stakingManager;
    IIdentityRegistry public immutable identityRegistry;
    IRewardPool public immutable rewardPool;

    uint256 public constant ONCHAIN_RESPONSE_DEADLINE = 30 minutes;
    uint256 public constant MIN_INACTIVITY_PERIOD = 10 minutes;

    enum ReportStatus {
        None,
        PendingVerification,
        OnchainChallengeIssued,
        Dismissed,
        Slashed
    }

    struct InactivityReport {
        uint256 reporterAgentId;
        uint256 targetAgentId;
        uint256 reportedAt;
        uint256 onchainDeadline;
        bool responded;
        bool slashed;
        ReportStatus status;
        uint256 previousSlashCount; // to determine 1st vs repeat
    }

    // agentId → last activity timestamp
    mapping(uint256 => uint256) private _lastActivity;

    // targetAgentId → challengeHash → InactivityReport
    mapping(uint256 => mapping(bytes32 => InactivityReport)) private _reports;

    // agentId → total inactivity slash count
    mapping(uint256 => uint256) private _inactivitySlashCount;

    // Authorized callers (OracleRequestManager can record activity)
    mapping(address => bool) public authorizedCallers;

    modifier onlyAuthorizedCaller() {
        require(authorizedCallers[msg.sender] || msg.sender == owner(), "not authorized");
        _;
    }

    constructor(address _token, address _stakingManager, address _identityRegistry, address _rewardPool)
        Ownable(msg.sender)
    {
        token = IERC20(_token);
        stakingManager = IStakingManager(_stakingManager);
        identityRegistry = IIdentityRegistry(_identityRegistry);
        rewardPool = IRewardPool(_rewardPool);
    }

    /// @notice Set authorized caller
    function setAuthorizedCaller(address caller, bool authorized) external onlyOwner {
        authorizedCallers[caller] = authorized;
    }

    /// @inheritdoc ILivenessMonitor
    function reportInactive(uint256 reporterAgentId, uint256 targetAgentId) external {
        // Verify reporter
        address reporterWallet = identityRegistry.getAgentWallet(reporterAgentId);
        require(msg.sender == reporterWallet, "not reporter wallet");
        require(stakingManager.isActive(reporterAgentId), "reporter not active");

        // Verify target
        require(identityRegistry.agentExists(targetAgentId), "target not registered");
        require(stakingManager.isActive(targetAgentId), "target not active");
        require(reporterAgentId != targetAgentId, "cannot self-report");

        // Verify target has been inactive for at least MIN_INACTIVITY_PERIOD
        uint256 lastAct = _lastActivity[targetAgentId];
        if (lastAct > 0) {
            require(block.timestamp >= lastAct + MIN_INACTIVITY_PERIOD, "target recently active");
        }

        // Generate challenge hash
        bytes32 challengeHash = keccak256(abi.encodePacked(blockhash(block.number - 1), reporterAgentId, targetAgentId));

        // Check no pending report
        require(
            _reports[targetAgentId][challengeHash].status == ReportStatus.None, "report already exists for this hash"
        );

        _reports[targetAgentId][challengeHash] = InactivityReport({
            reporterAgentId: reporterAgentId,
            targetAgentId: targetAgentId,
            reportedAt: block.timestamp,
            onchainDeadline: 0,
            responded: false,
            slashed: false,
            status: ReportStatus.PendingVerification,
            previousSlashCount: _inactivitySlashCount[targetAgentId]
        });

        emit InactivityReported(reporterAgentId, targetAgentId, challengeHash, block.timestamp);
    }

    /// @inheritdoc ILivenessMonitor
    function requestOnchainResponse(uint256 targetAgentId, bytes32 challengeHash) external {
        InactivityReport storage report = _reports[targetAgentId][challengeHash];
        require(report.status == ReportStatus.PendingVerification, "not pending verification");

        // Only the original reporter can escalate to on-chain challenge
        address reporterWallet = identityRegistry.getAgentWallet(report.reporterAgentId);
        require(msg.sender == reporterWallet, "only reporter can escalate");

        uint256 deadline = block.timestamp + ONCHAIN_RESPONSE_DEADLINE;
        report.onchainDeadline = deadline;
        report.status = ReportStatus.OnchainChallengeIssued;

        emit OnchainChallengeIssued(targetAgentId, challengeHash, deadline);
    }

    /// @inheritdoc ILivenessMonitor
    function respondToChallenge(uint256 agentId, bytes32 challengeHash, bytes calldata response) external {
        InactivityReport storage report = _reports[agentId][challengeHash];
        require(report.status == ReportStatus.OnchainChallengeIssued, "no challenge issued");
        require(block.timestamp <= report.onchainDeadline, "deadline passed");

        address agentWallet = identityRegistry.getAgentWallet(agentId);
        require(msg.sender == agentWallet, "not agent wallet");

        // Accept response (in MVP, any response is valid)
        require(response.length > 0, "empty response");

        report.responded = true;
        report.status = ReportStatus.Dismissed;
        _lastActivity[agentId] = block.timestamp;

        emit ChallengeResponded(agentId, challengeHash, block.timestamp);
        emit ReportDismissed(agentId, challengeHash, "agent responded");
    }

    /// @inheritdoc ILivenessMonitor
    function executeInactivitySlashing(uint256 agentId, bytes32 challengeHash) external {
        InactivityReport storage report = _reports[agentId][challengeHash];
        require(report.status == ReportStatus.OnchainChallengeIssued, "no challenge issued");
        require(block.timestamp > report.onchainDeadline, "deadline not passed");
        require(!report.responded, "agent responded");
        require(!report.slashed, "already slashed");

        // Determine slash rate (1st vs repeat)
        uint256 slashRate = report.previousSlashCount > 0
            ? SlashingCalculator.INACTIVITY_REPEAT_RATE
            : SlashingCalculator.INACTIVITY_FIRST_RATE;

        (uint256 stakedAmount,,) = stakingManager.getStake(agentId);
        uint256 slashAmount = SlashingCalculator.calculateSlashAmount(stakedAmount, slashRate);

        string memory reason =
            report.previousSlashCount > 0 ? "inactivity_repeat" : "inactivity_first";

        // Execute slash
        if (slashAmount > 0) {
            stakingManager.slash(agentId, slashAmount, reason);

            // Distribute: 50% reporter, 50% treasury
            uint256 reporterShare =
                SlashingCalculator.calculateShare(slashAmount, SlashingCalculator.INACTIVITY_REPORTER_SHARE);
            uint256 treasuryShare = slashAmount - reporterShare;

            // Deposit reporter reward
            if (reporterShare > 0) {
                uint256[] memory beneficiaries = new uint256[](1);
                uint256[] memory amounts = new uint256[](1);
                beneficiaries[0] = report.reporterAgentId;
                amounts[0] = reporterShare;
                token.approve(address(rewardPool), reporterShare);
                rewardPool.deposit(beneficiaries, amounts, "slash_inactivity_reporter");
            }

            // Deposit treasury
            if (treasuryShare > 0) {
                token.approve(address(rewardPool), treasuryShare);
                rewardPool.depositToTreasury(treasuryShare, "slash_inactivity_treasury");
            }
        }

        report.slashed = true;
        report.status = ReportStatus.Slashed;
        _inactivitySlashCount[agentId]++;

        (uint256 newStake,,) = stakingManager.getStake(agentId);

        emit InactivitySlashed(agentId, report.reporterAgentId, slashAmount, reason, newStake);
    }

    /// @inheritdoc ILivenessMonitor
    function getLastActivity(uint256 agentId) external view returns (uint256) {
        return _lastActivity[agentId];
    }

    /// @inheritdoc ILivenessMonitor
    function getReport(uint256 targetAgentId, bytes32 challengeHash)
        external
        view
        returns (
            uint256 reporterAgentId,
            uint256 reportedAt,
            uint256 onchainDeadline,
            bool responded,
            bool slashed
        )
    {
        InactivityReport storage r = _reports[targetAgentId][challengeHash];
        return (r.reporterAgentId, r.reportedAt, r.onchainDeadline, r.responded, r.slashed);
    }

    /// @inheritdoc ILivenessMonitor
    function recordActivity(uint256 agentId) external onlyAuthorizedCaller {
        _lastActivity[agentId] = block.timestamp;
    }
}
