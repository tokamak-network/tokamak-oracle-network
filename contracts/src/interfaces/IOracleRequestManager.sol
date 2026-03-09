// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title IOracleRequestManager — Oracle request creation, submission, finalization
interface IOracleRequestManager {
    enum RequestStatus {
        Pending,
        Submitted,
        Disputed,
        Finalized,
        Failed
    }

    /// @notice Response format that agents must conform to
    enum ResponseFormat {
        YesNo,   // 0 — result must be "YES" or "NO"
        UpDown   // 1 — result must be "UP" or "DOWN"
    }

    struct OracleRequest {
        uint256 requestId;
        address requester;
        bytes32 queryHash;
        string queryURI;
        uint256 quorumRequired;
        uint256 createdAt;
        uint256 startTime; // Execution start time
        uint256 deadline;
        uint256 disputeWindow;
        ResponseFormat responseFormat;
        uint256 interval; // 0 = one-time, >0 = periodical (seconds)
        RequestStatus status;
    }

    struct Judgment {
        uint256 requestId;
        uint256 agentId;
        bytes32 resultHash;
        bytes signature;
    }

    /// @notice Create a new oracle request
    function createRequest(
        string calldata queryURI,
        bytes32 queryHash,
        ResponseFormat responseFormat,
        uint256 quorumRequired,
        uint256 startTime,
        uint256 deadline,
        uint256 disputeWindow,
        uint256 interval
    ) external returns (uint256 requestId);

    /// @notice Subscribe to request results
    function subscribe(uint256 requestId) external;

    /// @notice Unsubscribe from request results
    function unsubscribe(uint256 requestId) external;

    /// @notice Get subscribers for a request
    function getSubscribers(uint256 requestId) external view returns (address[] memory);

    /// @notice Submit quorum result on-chain
    function submitResult(uint256 requestId, bytes32 resultHash, bytes calldata result, Judgment[] calldata judgments)
        external;

    /// @notice Finalize result after dispute window
    function finalizeResult(uint256 requestId) external;

    /// @notice Get request details
    function getRequest(uint256 requestId) external view returns (OracleRequest memory);

    /// @notice Get submitted result
    function getSubmittedResult(uint256 requestId)
        external
        view
        returns (bytes32 resultHash, bytes memory result, uint256 submitterAgentId, uint256 disputeDeadline);

    /// @notice Mark a request as Failed if its deadline has passed without submission
    function expireRequest(uint256 requestId) external;

    /// @notice Get total request count
    function requestCount() external view returns (uint256);

    /// @notice Set the liveness monitor contract
    function setLivenessMonitor(address _livenessMonitor) external;

    /// @notice Get the current sequence number (= number of completed cycles) for a request
    function getSequenceNumber(uint256 requestId) external view returns (uint256);

    /// @notice Get a historical result for a specific cycle
    function getHistoricalResult(uint256 requestId, uint256 sequenceNumber)
        external
        view
        returns (
            bytes32 resultHash,
            bytes memory result,
            uint256 submitterAgentId,
            uint256 disputeDeadline,
            uint256[] memory participantAgentIds
        );

    // Events
    event OracleRequestCreated(
        uint256 indexed requestId,
        address indexed requester,
        bytes32 queryHash,
        string queryURI,
        ResponseFormat responseFormat,
        uint256 quorumRequired,
        uint256 startTime,
        uint256 deadline
    );

    event ResultSubmitted(
        uint256 indexed requestId, bytes32 resultHash, uint256 indexed submitterAgentId, uint256 disputeDeadline
    );

    event ResultFinalized(uint256 indexed requestId, bytes32 resultHash, bytes result);
    event CallbackExecuted(uint256 indexed requestId, address indexed target, bool success);
    event RequestFailed(uint256 indexed requestId, string reason);
    event Subscribed(uint256 indexed requestId, address indexed subscriber);
    event Unsubscribed(uint256 indexed requestId, address indexed subscriber);
}
