// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "../interfaces/IOracleRequestManager.sol";
import "../interfaces/ITokamakOracleCallback.sol";
import "../interfaces/IStakingManager.sol";
import "../interfaces/IIdentityRegistry.sol";
import "../interfaces/ILivenessMonitor.sol";
import "../interfaces/IRewardPool.sol";
import "../libraries/JudgmentVerifier.sol";
import "../libraries/SlashingCalculator.sol";

/// @title OracleRequestManager — Oracle request creation, submission, finalization
contract OracleRequestManager is IOracleRequestManager, Ownable {
    using SafeERC20 for IERC20;

    IStakingManager public immutable stakingManager;
    IIdentityRegistry public immutable identityRegistry;
    IERC20 public immutable tonToken;
    IRewardPool public immutable rewardPool;

    /// @notice Fee to create a new oracle request (100 TON)
    uint256 public constant REGISTRATION_FEE = 100 * 10 ** 18;

    /// @notice Daily subscription fee per subscriber (1 TON)
    uint256 public constant DAILY_SUBSCRIPTION_FEE = 1 * 10 ** 18;

    /// @notice Seconds per day
    uint256 private constant SECONDS_PER_DAY = 86400;

    /// @notice Maximum number of subscribers to prevent gas exhaustion
    uint256 public constant MAX_SUBSCRIBERS = 100;

    /// @notice Gas limit for callback execution to prevent gas exhaustion attacks
    uint256 public constant CALLBACK_GAS_LIMIT = 200_000;

    // Metrics (On-chain)
    uint256 public totalRequests;
    uint256 public totalFinalized;
    uint256 public totalFailed;

    // Related contracts
    address public disputeResolution;
    address public livenessMonitor;

    uint256 private _requestCount;

    // requestId → OracleRequest
    mapping(uint256 => OracleRequest) private _requests;

    // --- Subscriber system ---

    struct Subscriber {
        address callbackAddress; // callback contract
        uint256 creditBalance; // deposited TON credits
        uint256 lastChargedAt; // last charge timestamp
        bool active; // active status
    }

    // requestId → subscriber address → Subscriber info
    mapping(uint256 => mapping(address => Subscriber)) private _subscriberInfo;

    // requestId → subscriber address list (for iteration)
    mapping(uint256 => address[]) private _subscriberList;

    // requestId → address → bool (quick lookup)
    mapping(uint256 => mapping(address => bool)) private _isSubscriber;

    // requestId → submitted result data
    struct SubmittedResult {
        bytes32 resultHash;
        bytes result;
        uint256 submitterAgentId;
        uint256 disputeDeadline;
        uint256[] participantAgentIds;
    }

    mapping(uint256 => SubmittedResult) private _submittedResults;

    constructor(address _stakingManager, address _identityRegistry, address _tonToken, address _rewardPool)
        Ownable(msg.sender)
    {
        stakingManager = IStakingManager(_stakingManager);
        identityRegistry = IIdentityRegistry(_identityRegistry);
        tonToken = IERC20(_tonToken);
        rewardPool = IRewardPool(_rewardPool);
    }

    /// @notice Set the dispute resolution contract
    function setDisputeResolution(address _disputeResolution) external onlyOwner {
        disputeResolution = _disputeResolution;
    }

    /// @inheritdoc IOracleRequestManager
    function setLivenessMonitor(address _livenessMonitor) external onlyOwner {
        livenessMonitor = _livenessMonitor;
    }

    /// @notice Mark request as disputed (only callable by DisputeResolution)
    function markDisputed(uint256 requestId) external {
        require(msg.sender == disputeResolution, "only dispute resolution");
        require(_requests[requestId].status == RequestStatus.Submitted, "not submitted");
        _requests[requestId].status = RequestStatus.Disputed;
    }

    /// @notice Override result after dispute (only callable by DisputeResolution)
    function overrideResult(uint256 requestId, bytes32 newResultHash, bytes calldata newResult) external {
        require(msg.sender == disputeResolution, "only dispute resolution");
        _validateResponseFormat(_requests[requestId].responseFormat, newResult);

        _submittedResults[requestId].resultHash = newResultHash;
        _submittedResults[requestId].result = newResult;

        _finalize(requestId, newResultHash, newResult);
    }

    /// @notice Finalize from dispute resolution
    function markFinalized(uint256 requestId) external {
        require(msg.sender == disputeResolution, "only dispute resolution");

        bytes32 rh = _submittedResults[requestId].resultHash;
        bytes memory r = _submittedResults[requestId].result;

        _finalize(requestId, rh, r);
    }

    // Pre-computed keccak256 hashes for response format validation
    bytes32 private constant HASH_YES = keccak256("YES");
    bytes32 private constant HASH_NO = keccak256("NO");
    bytes32 private constant HASH_UP = keccak256("UP");
    bytes32 private constant HASH_DOWN = keccak256("DOWN");

    /// @inheritdoc IOracleRequestManager
    function createRequest(
        string calldata queryURI,
        bytes32 queryHash,
        ResponseFormat responseFormat,
        uint256 quorumRequired,
        uint256 startTime,
        uint256 deadline,
        uint256 disputeWindow
    ) external returns (uint256 requestId) {
        require(bytes(queryURI).length > 0, "empty queryURI");
        require(quorumRequired > 0, "zero quorum");
        require(startTime >= block.timestamp, "startTime in past");
        require(deadline > startTime, "deadline before startTime");
        require(disputeWindow > 0, "zero dispute window");
        require(quorumRequired <= stakingManager.activeAgentCount(), "quorum exceeds active agents");

        // Collect 100 TON from requester → treasury
        tonToken.safeTransferFrom(msg.sender, address(this), REGISTRATION_FEE);
        tonToken.approve(address(rewardPool), REGISTRATION_FEE);
        rewardPool.depositToTreasury(REGISTRATION_FEE, "oracle_creation_fee");

        requestId = _requestCount++;
        totalRequests++;

        _requests[requestId] = OracleRequest({
            requestId: requestId,
            requester: msg.sender,
            queryHash: queryHash,
            queryURI: queryURI,
            quorumRequired: quorumRequired,
            createdAt: block.timestamp,
            startTime: startTime,
            deadline: deadline,
            disputeWindow: disputeWindow,
            responseFormat: responseFormat,
            status: RequestStatus.Pending
        });

        emit OracleRequestCreated(
            requestId, msg.sender, queryHash, queryURI, responseFormat, quorumRequired, startTime, deadline
        );
    }

    // ─── Subscription system ───

    /// @inheritdoc IOracleRequestManager
    function subscribe(uint256 requestId, address callbackAddress) external {
        require(requestId < _requestCount, "invalid requestId");
        require(_requests[requestId].status != RequestStatus.Finalized, "already finalized");
        require(_requests[requestId].status != RequestStatus.Failed, "already failed");
        require(!_isSubscriber[requestId][msg.sender], "already subscribed");
        require(_subscriberList[requestId].length < MAX_SUBSCRIBERS, "max subscribers reached");
        require(callbackAddress.code.length > 0, "callback must be a contract");

        _subscriberInfo[requestId][msg.sender] = Subscriber({
            callbackAddress: callbackAddress,
            creditBalance: 0,
            lastChargedAt: block.timestamp,
            active: true
        });
        _subscriberList[requestId].push(msg.sender);
        _isSubscriber[requestId][msg.sender] = true;

        emit Subscribed(requestId, msg.sender, callbackAddress);
    }

    /// @inheritdoc IOracleRequestManager
    function unsubscribe(uint256 requestId) external {
        require(_isSubscriber[requestId][msg.sender], "not subscribed");

        // Remove from list
        address[] storage list = _subscriberList[requestId];
        for (uint256 i = 0; i < list.length; i++) {
            if (list[i] == msg.sender) {
                list[i] = list[list.length - 1];
                list.pop();
                break;
            }
        }
        _isSubscriber[requestId][msg.sender] = false;
        _subscriberInfo[requestId][msg.sender].active = false;

        emit Unsubscribed(requestId, msg.sender);
    }

    /// @inheritdoc IOracleRequestManager
    function depositCredits(uint256 requestId, uint256 amount) external {
        require(_isSubscriber[requestId][msg.sender], "not a subscriber");
        require(_subscriberInfo[requestId][msg.sender].active, "subscription inactive");
        require(amount > 0, "zero amount");

        tonToken.safeTransferFrom(msg.sender, address(this), amount);
        _subscriberInfo[requestId][msg.sender].creditBalance += amount;

        emit CreditsDeposited(
            requestId, msg.sender, amount, _subscriberInfo[requestId][msg.sender].creditBalance
        );
    }

    /// @inheritdoc IOracleRequestManager
    function withdrawCredits(uint256 requestId, uint256 amount) external {
        Subscriber storage sub = _subscriberInfo[requestId][msg.sender];
        require(sub.creditBalance >= amount, "insufficient credits");
        require(amount > 0, "zero amount");

        sub.creditBalance -= amount;
        tonToken.safeTransfer(msg.sender, amount);

        emit CreditsWithdrawn(requestId, msg.sender, amount, sub.creditBalance);
    }

    /// @inheritdoc IOracleRequestManager
    function getSubscriberInfo(uint256 requestId, address subscriber)
        external
        view
        returns (address callbackAddress, uint256 creditBalance, uint256 lastChargedAt, bool active)
    {
        Subscriber storage sub = _subscriberInfo[requestId][subscriber];
        return (sub.callbackAddress, sub.creditBalance, sub.lastChargedAt, sub.active);
    }

    /// @inheritdoc IOracleRequestManager
    function getSubscribers(uint256 requestId) external view returns (address[] memory) {
        return _subscriberList[requestId];
    }

    // ─── Result submission ───

    /// @inheritdoc IOracleRequestManager
    function submitResult(uint256 requestId, bytes32 resultHash, bytes calldata result, Judgment[] calldata judgments)
        external
    {
        OracleRequest storage req = _requests[requestId];
        require(req.status == RequestStatus.Pending, "not pending");
        require(block.timestamp >= req.startTime, "too early");
        require(block.timestamp <= req.deadline, "deadline passed");

        // Verify submitter is a registered active agent
        uint256 submitterAgentId = identityRegistry.getAgentIdByAddress(msg.sender);
        require(stakingManager.isActive(submitterAgentId), "submitter not active");

        // Verify result hash matches
        bytes32 computedHash = JudgmentVerifier.computeResultHash(requestId, result);
        require(computedHash == resultHash, "result hash mismatch");

        // Verify judgments meet quorum
        require(judgments.length >= req.quorumRequired, "insufficient quorum");

        // Verify each judgment signature and track participants
        uint256[] memory participants = new uint256[](judgments.length);

        for (uint256 i = 0; i < judgments.length; i++) {
            Judgment calldata j = judgments[i];
            require(j.requestId == requestId, "wrong requestId");
            require(j.resultHash == resultHash, "result hash mismatch in judgment");

            // Verify signature → recover signer → match to agentId
            address signer = JudgmentVerifier.recoverJudgmentSigner(j.requestId, j.resultHash, j.signature);
            address agentWallet = identityRegistry.getAgentWallet(j.agentId);
            require(signer == agentWallet, "invalid signature");
            require(stakingManager.isActive(j.agentId), "agent not active");

            // Check for duplicates (O(n²) but quorum size is small)
            for (uint256 k = 0; k < i; k++) {
                require(participants[k] != j.agentId, "duplicate agentId");
            }

            participants[i] = j.agentId;
        }

        // Validate response format
        _validateResponseFormat(req.responseFormat, result);

        // Store result
        uint256 disputeDeadline = block.timestamp + req.disputeWindow;
        _submittedResults[requestId] = SubmittedResult({
            resultHash: resultHash,
            result: result,
            submitterAgentId: submitterAgentId,
            disputeDeadline: disputeDeadline,
            participantAgentIds: participants
        });

        req.status = RequestStatus.Submitted;

        // Record activity for all participants in LivenessMonitor
        if (livenessMonitor != address(0)) {
            ILivenessMonitor(livenessMonitor).recordActivity(submitterAgentId);
            for (uint256 i = 0; i < participants.length; i++) {
                ILivenessMonitor(livenessMonitor).recordActivity(participants[i]);
            }
        }

        emit ResultSubmitted(requestId, resultHash, submitterAgentId, disputeDeadline);
    }

    /// @inheritdoc IOracleRequestManager
    function finalizeResult(uint256 requestId) external {
        OracleRequest storage req = _requests[requestId];
        require(req.status == RequestStatus.Submitted, "not submitted");

        SubmittedResult storage sr = _submittedResults[requestId];
        require(block.timestamp > sr.disputeDeadline, "dispute window active");

        _finalize(requestId, sr.resultHash, sr.result);
    }

    function _finalize(uint256 requestId, bytes32 resultHash, bytes memory result) internal {
        OracleRequest storage req = _requests[requestId];

        // 1. Settle subscription fees + execute callbacks
        uint256 totalCollected = _settleAndCallback(requestId, result);

        // 2. Distribute subscription rewards (if any fees collected)
        if (totalCollected > 0) {
            _distributeSubscriptionRewards(requestId, totalCollected);
        }

        // 3. Mark as finalized
        req.status = RequestStatus.Finalized;
        totalFinalized++;

        emit ResultFinalized(requestId, resultHash, result);
    }

    /// @dev Settle subscription fees via lazy charging and execute callbacks for active subscribers
    function _settleAndCallback(uint256 requestId, bytes memory result) internal returns (uint256 totalCollected) {
        address[] storage subscribers = _subscriberList[requestId];

        for (uint256 i = 0; i < subscribers.length; i++) {
            address subAddr = subscribers[i];
            Subscriber storage sub = _subscriberInfo[requestId][subAddr];

            if (!sub.active) continue;

            // Lazy charging: days passed × 1 TON
            uint256 daysPassed = (block.timestamp - sub.lastChargedAt) / SECONDS_PER_DAY;
            if (daysPassed == 0) daysPassed = 1; // Minimum 1 day charge

            uint256 charge = daysPassed * DAILY_SUBSCRIPTION_FEE;

            if (sub.creditBalance >= charge) {
                sub.creditBalance -= charge;
                sub.lastChargedAt = block.timestamp;
                totalCollected += charge;

                emit SubscriptionCharged(requestId, subAddr, charge, daysPassed);

                // Execute callback
                if (sub.callbackAddress.code.length > 0) {
                    try ITokamakOracleCallback(sub.callbackAddress).tokamakOracleCallback{gas: CALLBACK_GAS_LIMIT}(
                        requestId, result
                    ) {
                        emit CallbackExecuted(requestId, sub.callbackAddress, true);
                    } catch {
                        emit CallbackExecuted(requestId, sub.callbackAddress, false);
                    }
                }
            } else {
                // Insufficient credits → deactivate, skip callback
                sub.active = false;
                emit SubscriptionDeactivated(requestId, subAddr, "insufficient credits");
            }
        }
    }

    /// @dev Distribute collected subscription fees: 50% designer, 50% agents
    function _distributeSubscriptionRewards(uint256 requestId, uint256 totalCollected) internal {
        address designer = _requests[requestId].requester;
        uint256[] memory participants = _submittedResults[requestId].participantAgentIds;

        uint256 designerShare =
            SlashingCalculator.calculateShare(totalCollected, SlashingCalculator.SUBSCRIPTION_DESIGNER_SHARE);
        uint256 agentShare = totalCollected - designerShare;

        // Approve total amount to RewardPool
        tonToken.approve(address(rewardPool), totalCollected);

        // Designer reward
        rewardPool.depositForDesigner(designer, designerShare, "subscription_designer_reward");

        // Agent reward (equal split among participants)
        if (participants.length > 0 && agentShare > 0) {
            uint256 perAgent = agentShare / participants.length;
            uint256 dust = agentShare - (perAgent * participants.length);

            uint256[] memory amounts = new uint256[](participants.length);
            for (uint256 i = 0; i < participants.length; i++) {
                amounts[i] = perAgent;
            }
            rewardPool.deposit(participants, amounts, "subscription_agent_reward");

            // Dust goes to treasury
            if (dust > 0) {
                rewardPool.depositToTreasury(dust, "subscription_reward_dust");
            }
        } else if (agentShare > 0) {
            // No participants (edge case) → all to treasury
            rewardPool.depositToTreasury(agentShare, "subscription_agent_share_no_participants");
        }

        emit RewardDistributed(requestId, designerShare, agentShare, totalCollected);
    }

    /// @notice Mark a request as Failed if its deadline has passed and no result was submitted.
    ///         Anyone can call this to clean up expired requests.
    function expireRequest(uint256 requestId) external {
        OracleRequest storage req = _requests[requestId];
        require(req.status == RequestStatus.Pending, "not pending");
        require(block.timestamp > req.deadline, "deadline not passed");

        req.status = RequestStatus.Failed;
        totalFailed++;

        emit RequestFailed(requestId, "deadline expired without submission");
    }

    /// @inheritdoc IOracleRequestManager
    function getRequest(uint256 requestId) external view returns (OracleRequest memory) {
        return _requests[requestId];
    }

    /// @inheritdoc IOracleRequestManager
    function getSubmittedResult(uint256 requestId)
        external
        view
        returns (bytes32 resultHash, bytes memory result, uint256 submitterAgentId, uint256 disputeDeadline)
    {
        SubmittedResult storage sr = _submittedResults[requestId];
        return (sr.resultHash, sr.result, sr.submitterAgentId, sr.disputeDeadline);
    }

    /// @notice Get participant agent IDs for a submitted result
    function getParticipants(uint256 requestId) external view returns (uint256[] memory) {
        return _submittedResults[requestId].participantAgentIds;
    }

    /// @inheritdoc IOracleRequestManager
    function requestCount() external view returns (uint256) {
        return _requestCount;
    }

    /// @dev Validate that the submitted result conforms to the request's response format.
    ///      result is abi.encode(string), so we decode it and compare via keccak256.
    function _validateResponseFormat(ResponseFormat format, bytes memory result) internal pure {
        // Decode the ABI-encoded string from the result bytes
        string memory decoded = abi.decode(result, (string));
        bytes32 h = keccak256(bytes(decoded));

        if (format == ResponseFormat.YesNo) {
            require(h == HASH_YES || h == HASH_NO, "result must be YES or NO");
        } else if (format == ResponseFormat.UpDown) {
            require(h == HASH_UP || h == HASH_DOWN, "result must be UP or DOWN");
        }
    }
}
