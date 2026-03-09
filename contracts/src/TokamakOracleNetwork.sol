// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/Ownable.sol";
import "./core/OracleRequestManager.sol";
import "./core/StakingManager.sol";
import "./core/DisputeResolution.sol";
import "./core/LivenessMonitor.sol";
import "./core/RewardPool.sol";
import "./erc8004/IdentityRegistry.sol";

/// @title TokamakOracleNetwork — Main entry point / router
/// @dev Provides a single deployment address with references to all sub-contracts
contract TokamakOracleNetwork is Ownable {
    IdentityRegistry public immutable identityRegistry;
    StakingManager public immutable stakingManager;
    OracleRequestManager public immutable oracleRequestManager;
    DisputeResolution public immutable disputeResolution;
    LivenessMonitor public immutable livenessMonitor;
    RewardPool public immutable rewardPool;

    constructor(
        address _identityRegistry,
        address _stakingManager,
        address _oracleRequestManager,
        address _disputeResolution,
        address _livenessMonitor,
        address _rewardPool
    ) Ownable(msg.sender) {
        identityRegistry = IdentityRegistry(_identityRegistry);
        stakingManager = StakingManager(_stakingManager);
        oracleRequestManager = OracleRequestManager(_oracleRequestManager);
        disputeResolution = DisputeResolution(_disputeResolution);
        livenessMonitor = LivenessMonitor(_livenessMonitor);
        rewardPool = RewardPool(_rewardPool);
    }

    /// @notice Get all contract addresses
    function getContractAddresses()
        external
        view
        returns (
            address _identityRegistry,
            address _stakingManager,
            address _oracleRequestManager,
            address _disputeResolution,
            address _livenessMonitor,
            address _rewardPool
        )
    {
        return (
            address(identityRegistry),
            address(stakingManager),
            address(oracleRequestManager),
            address(disputeResolution),
            address(livenessMonitor),
            address(rewardPool)
        );
    }
}
