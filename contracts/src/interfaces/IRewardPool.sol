// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title IRewardPool — Pull-pattern reward pool for fee and slashing revenue distribution
interface IRewardPool {
    /// @notice Deposit rewards for beneficiaries
    function deposit(uint256[] calldata beneficiaries, uint256[] calldata amounts, string calldata reason) external;

    /// @notice Deposit to protocol treasury
    function depositToTreasury(uint256 amount, string calldata reason) external;

    /// @notice Claim all pending rewards for an agent
    function claim(uint256 agentId) external;

    /// @notice Claim partial rewards for an agent
    function claimPartial(uint256 agentId, uint256 amount) external;

    /// @notice Claim treasury funds
    function claimTreasury(address to, uint256 amount) external;

    /// @notice Get pending reward balance for an agent
    function pendingReward(uint256 agentId) external view returns (uint256 balance);

    /// @notice Get pending treasury balance
    function pendingTreasuryReward() external view returns (uint256 balance);

    /// @notice Get total pool balance
    function totalPoolBalance() external view returns (uint256 total);

    // --- Designer rewards (address-based) ---

    /// @notice Deposit rewards for an oracle designer (address-based)
    function depositForDesigner(address designer, uint256 amount, string calldata reason) external;

    /// @notice Claim all pending designer rewards (msg.sender)
    function claimDesignerReward() external;

    /// @notice Get pending designer reward balance
    function pendingDesignerReward(address designer) external view returns (uint256);

    // Events
    event RewardDeposited(uint256 indexed agentId, uint256 amount, string reason, uint256 newPendingBalance);
    event TreasuryDeposited(uint256 amount, string reason, uint256 newTreasuryBalance);
    event RewardClaimed(uint256 indexed agentId, address indexed to, uint256 amount, uint256 remainingBalance);
    event TreasuryClaimed(address indexed to, uint256 amount, uint256 remainingBalance);
    event DesignerRewardDeposited(address indexed designer, uint256 amount, string reason, uint256 newBalance);
    event DesignerRewardClaimed(address indexed designer, uint256 amount, uint256 remainingBalance);
}
