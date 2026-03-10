// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title SlashingCalculator — Calculate slashing amounts based on basis points
library SlashingCalculator {
    uint256 constant BASIS_POINTS = 10000;

    // Slashing rates (basis points)
    uint256 constant DISSENT_RESULT_RATE = 1000; // 10%
    uint256 constant DISSENT_VOTE_RATE = 500; // 5%
    uint256 constant INACTIVITY_FIRST_RATE = 200; // 2%
    uint256 constant INACTIVITY_REPEAT_RATE = 500; // 5%

    // Slashing revenue distribution (basis points)
    uint256 constant DISSENT_RESULT_MAJORITY_SHARE = 5000; // 50%
    uint256 constant DISSENT_RESULT_TREASURY_SHARE = 5000; // 50%
    uint256 constant DISSENT_VOTE_TREASURY_SHARE = 10000; // 100%
    uint256 constant INACTIVITY_REPORTER_SHARE = 5000; // 50%
    uint256 constant INACTIVITY_TREASURY_SHARE = 5000; // 50%

    // Reward distribution (basis points) — legacy, kept for reference
    uint256 constant ORACLE_PARTICIPANTS_SHARE = 8000; // 80%
    uint256 constant SUBMITTER_SHARE = 1000; // 10%
    uint256 constant TREASURY_SHARE = 1000; // 10%

    // Subscription fee distribution (basis points)
    uint256 constant SUBSCRIPTION_DESIGNER_SHARE = 5000; // 50%
    uint256 constant SUBSCRIPTION_AGENT_SHARE = 5000; // 50%

    /// @notice Calculate slashing amount
    function calculateSlashAmount(uint256 stakedAmount, uint256 rateBps) internal pure returns (uint256) {
        return (stakedAmount * rateBps) / BASIS_POINTS;
    }

    /// @notice Calculate share amount from total
    function calculateShare(uint256 totalAmount, uint256 shareBps) internal pure returns (uint256) {
        return (totalAmount * shareBps) / BASIS_POINTS;
    }
}
