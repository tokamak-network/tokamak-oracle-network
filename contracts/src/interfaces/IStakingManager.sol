// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title IStakingManager — Agent staking and slashing management
interface IStakingManager {
    /// @notice Stake tokens for an agent (requires prior TON approval)
    function stake(uint256 agentId, uint256 amount) external;

    /// @notice Request unstake (starts cooldown)
    function requestUnstake(uint256 agentId) external;

    /// @notice Execute unstake after cooldown period
    function unstake(uint256 agentId) external;

    /// @notice Slash an agent's stake (only callable by authorized contracts)
    function slash(uint256 agentId, uint256 amount, string calldata reason) external;

    /// @notice Get agent staking info
    function getStake(uint256 agentId) external view returns (uint256 staked, uint256 slashed, bool active);

    /// @notice Check if agent is active
    function isActive(uint256 agentId) external view returns (bool);

    /// @notice Get minimum stake requirement
    function minimumStake() external view returns (uint256);

    /// @notice Get total number of active agents
    function activeAgentCount() external view returns (uint256);

    /// @notice Get active agent ID by index
    function activeAgentAt(uint256 index) external view returns (uint256);

    // Events
    event Staked(uint256 indexed agentId, uint256 amount, uint256 totalStake);
    event UnstakeRequested(uint256 indexed agentId, uint256 unlockTime);
    event Unstaked(uint256 indexed agentId, uint256 amount);
    event Slashed(uint256 indexed agentId, uint256 amount, string reason, uint256 remainingStake);
    event AgentActivated(uint256 indexed agentId);
    event AgentDeactivated(uint256 indexed agentId);
}
