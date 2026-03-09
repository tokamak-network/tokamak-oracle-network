// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title IDisputeResolution — Dispute and voting mechanism
interface IDisputeResolution {
    enum DisputeStatus {
        Active,
        OriginalWins,
        ChallengerWins,
        Expired
    }

    struct Dispute {
        uint256 disputeId;
        uint256 requestId;
        uint256 challengerAgentId;
        bytes32 originalResultHash;
        bytes32 challengerResultHash;
        bytes challengerResult;
        uint256 disputeStartTime;
        uint256 votingDeadline;
        DisputeStatus status;
    }

    /// @notice Submit a dissent transaction during dispute window
    function submitDissent(
        uint256 requestId,
        bytes32 challengerResultHash,
        bytes calldata challengerResult,
        bytes calldata signature
    ) external;

    /// @notice Vote on a dispute
    function vote(uint256 disputeId, bool support, bytes calldata signature) external;

    /// @notice Resolve dispute after voting deadline
    function resolveDispute(uint256 disputeId) external;

    /// @notice Get dispute details
    function getDispute(uint256 disputeId) external view returns (Dispute memory);

    /// @notice Get vote tally
    function getVoteTally(uint256 disputeId)
        external
        view
        returns (uint256 forOriginal, uint256 forChallenger, uint256 totalEligibleVoters);

    /// @notice Get dispute count
    function disputeCount() external view returns (uint256);

    /// @notice Get dispute ID for a request
    function getDisputeByRequest(uint256 requestId) external view returns (uint256);

    // Events
    event DissentSubmitted(
        uint256 indexed disputeId,
        uint256 indexed requestId,
        uint256 indexed challengerAgentId,
        bytes32 originalResultHash,
        bytes32 challengerResultHash,
        uint256 votingDeadline
    );

    event VoteCast(uint256 indexed disputeId, uint256 indexed agentId, bool support);

    event DisputeResolved(uint256 indexed disputeId, DisputeStatus result, bytes32 winningResultHash);
}
