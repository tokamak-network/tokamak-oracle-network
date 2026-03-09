// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title ILivenessMonitor — Agent liveness monitoring and inactivity slashing
interface ILivenessMonitor {
    /// @notice Report an inactive agent
    function reportInactive(uint256 reporterAgentId, uint256 targetAgentId) external;

    /// @notice Request on-chain response from target agent
    function requestOnchainResponse(uint256 targetAgentId, bytes32 challengeHash) external;

    /// @notice Respond to an inactivity challenge
    function respondToChallenge(uint256 agentId, bytes32 challengeHash, bytes calldata response) external;

    /// @notice Execute inactivity slashing after deadline
    function executeInactivitySlashing(uint256 agentId, bytes32 challengeHash) external;

    /// @notice Get agent's last activity timestamp
    function getLastActivity(uint256 agentId) external view returns (uint256 timestamp);

    /// @notice Get report details
    function getReport(uint256 targetAgentId, bytes32 challengeHash)
        external
        view
        returns (
            uint256 reporterAgentId,
            uint256 reportedAt,
            uint256 onchainDeadline,
            bool responded,
            bool slashed
        );

    /// @notice Update agent's last activity (called by OracleRequestManager on participation)
    function recordActivity(uint256 agentId) external;

    // Events
    event InactivityReported(
        uint256 indexed reporterAgentId, uint256 indexed targetAgentId, bytes32 challengeHash, uint256 reportedAt
    );

    event OnchainChallengeIssued(uint256 indexed targetAgentId, bytes32 challengeHash, uint256 onchainDeadline);

    event ChallengeResponded(uint256 indexed agentId, bytes32 challengeHash, uint256 respondedAt);

    event InactivitySlashed(
        uint256 indexed targetAgentId,
        uint256 indexed reporterAgentId,
        uint256 slashedAmount,
        string reason,
        uint256 newStakeBalance
    );

    event ReportDismissed(uint256 indexed targetAgentId, bytes32 challengeHash, string reason);
}
