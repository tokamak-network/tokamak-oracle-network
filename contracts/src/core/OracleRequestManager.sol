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
import "../libraries/JudgmentVerifier.sol";

/// @title OracleRequestManager — Oracle request creation, submission, finalization
contract OracleRequestManager is IOracleRequestManager, Ownable {
    using SafeERC20 for IERC20;

    IStakingManager public immutable stakingManager;
    IIdentityRegistry public immutable identityRegistry;
    IERC20 public immutable tonToken;

    /// @notice Fee to create a new oracle request (1000 TON)
    uint256 public constant REGISTRATION_FEE = 1000 * 10**18;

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

    // requestId → address[] (Subscribers)
    mapping(uint256 => address[]) private _subscribers;

    // requestId → address → bool (isSubscriber)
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

    // requestId → sequenceNumber → result
    mapping(uint256 => mapping(uint256 => SubmittedResult)) private _historicalResults;
    // requestId → current sequence number
    mapping(uint256 => uint256) private _sequenceNumbers;

    constructor(address _stakingManager, address _identityRegistry, address _tonToken) Ownable(msg.sender) {
        stakingManager = IStakingManager(_stakingManager);
        identityRegistry = IIdentityRegistry(_identityRegistry);
        tonToken = IERC20(_tonToken);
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
    bytes32 private constant HASH_YES  = keccak256("YES");
    bytes32 private constant HASH_NO   = keccak256("NO");
    bytes32 private constant HASH_UP   = keccak256("UP");
    bytes32 private constant HASH_DOWN = keccak256("DOWN");

    /// @inheritdoc IOracleRequestManager
    function createRequest(
        string calldata queryURI,
        bytes32 queryHash,
        ResponseFormat responseFormat,
        uint256 quorumRequired,
        uint256 startTime,
        uint256 deadline,
        uint256 disputeWindow,
        uint256 interval
    ) external returns (uint256 requestId) {
        require(bytes(queryURI).length > 0, "empty queryURI");
        require(quorumRequired > 0, "zero quorum");
        require(startTime >= block.timestamp, "startTime in past");
        require(deadline > startTime, "deadline before startTime");
        require(disputeWindow > 0, "zero dispute window");
        require(quorumRequired <= stakingManager.activeAgentCount(), "quorum exceeds active agents");

        // Collect 1000 TON from requester
        tonToken.safeTransferFrom(msg.sender, address(this), REGISTRATION_FEE);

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
            interval: interval,
            status: RequestStatus.Pending
        });

        emit OracleRequestCreated(requestId, msg.sender, queryHash, queryURI, responseFormat, quorumRequired, startTime, deadline);
    }

    /// @inheritdoc IOracleRequestManager
    function subscribe(uint256 requestId) external {
        require(requestId < _requestCount, "invalid requestId");
        require(_requests[requestId].status != RequestStatus.Finalized, "already finalized");
        require(_requests[requestId].status != RequestStatus.Failed, "already failed");
        require(!_isSubscriber[requestId][msg.sender], "already subscribed");
        require(_subscribers[requestId].length < MAX_SUBSCRIBERS, "max subscribers reached");
        require(msg.sender.code.length > 0, "not a contract");

        _subscribers[requestId].push(msg.sender);
        _isSubscriber[requestId][msg.sender] = true;
        emit Subscribed(requestId, msg.sender);
    }

    /// @inheritdoc IOracleRequestManager
    function unsubscribe(uint256 requestId) external {
        require(_isSubscriber[requestId][msg.sender], "not subscribed");
        
        // Remove from list
        address[] storage list = _subscribers[requestId];
        for (uint256 i = 0; i < list.length; i++) {
            if (list[i] == msg.sender) {
                list[i] = list[list.length - 1];
                list.pop();
                break;
            }
        }
        _isSubscriber[requestId][msg.sender] = false;
        emit Unsubscribed(requestId, msg.sender);
    }

    /// @inheritdoc IOracleRequestManager
    function getSubscribers(uint256 requestId) external view returns (address[] memory) {
        return _subscribers[requestId];
    }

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
        
        // Execute callbacks
        _executeCallbacks(requestId, result);
        emit ResultFinalized(requestId, resultHash, result);

        // Archive result
        uint256 seq = _sequenceNumbers[requestId]++;
        _historicalResults[requestId][seq] = _submittedResults[requestId];

        if (req.interval > 0) {
            req.status = RequestStatus.Pending;
            req.startTime += req.interval;
            req.deadline += req.interval;
            delete _submittedResults[requestId];
            emit OracleRequestCreated(requestId, req.requester, req.queryHash, req.queryURI, req.responseFormat, req.quorumRequired, req.startTime, req.deadline);
        } else {
            req.status = RequestStatus.Finalized;
            totalFinalized++;
        }
    }

    /// @notice Mark a request as Failed if its deadline has passed and no result was submitted.
    ///         Anyone can call this to clean up expired requests.
    function expireRequest(uint256 requestId) external {
        OracleRequest storage req = _requests[requestId];
        require(req.status == RequestStatus.Pending, "not pending");
        require(block.timestamp > req.deadline, "deadline not passed");

        if (req.interval > 0) {
            // Recurring oracle: skip current run and move to next
            req.startTime += req.interval;
            req.deadline += req.interval;
            emit OracleRequestCreated(requestId, req.requester, req.queryHash, req.queryURI, req.responseFormat, req.quorumRequired, req.startTime, req.deadline);
        } else {
            req.status = RequestStatus.Failed;
            totalFailed++;
        }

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

    /// @inheritdoc IOracleRequestManager
    function getSequenceNumber(uint256 requestId) external view returns (uint256) {
        return _sequenceNumbers[requestId];
    }

    /// @inheritdoc IOracleRequestManager
    function getHistoricalResult(uint256 requestId, uint256 sequenceNumber)
        external
        view
        returns (
            bytes32 resultHash,
            bytes memory result,
            uint256 submitterAgentId,
            uint256 disputeDeadline,
            uint256[] memory participantAgentIds
        )
    {
        SubmittedResult storage sr = _historicalResults[requestId][sequenceNumber];
        return (sr.resultHash, sr.result, sr.submitterAgentId, sr.disputeDeadline, sr.participantAgentIds);
    }

    /// @dev Execute callbacks to all subscribers.
    ///      Uses try-catch to ensure callback failure does not revert finalization.
    ///      Gas is capped per callback to prevent gas exhaustion attacks.
    function _executeCallbacks(uint256 requestId, bytes memory result) internal {
        address[] storage subscribers = _subscribers[requestId];
        for (uint256 i = 0; i < subscribers.length; i++) {
            address target = subscribers[i];
            // Even though we check at subscribe time, we check again for safety
            if (target.code.length == 0) continue; 

            try ITokamakOracleCallback(target).tokamakOracleCallback{gas: CALLBACK_GAS_LIMIT}(requestId, result) {
                emit CallbackExecuted(requestId, target, true);
            } catch {
                emit CallbackExecuted(requestId, target, false);
            }
        }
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
