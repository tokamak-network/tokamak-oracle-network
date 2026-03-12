// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Script.sol";
import "../src/mocks/MockTON.sol";
import "../src/mocks/MockCallbackReceiver.sol";
import "../src/erc8004/IdentityRegistry.sol";
import "../src/core/StakingManager.sol";
import "../src/core/OracleRequestManager.sol";
import "../src/core/DisputeResolution.sol";
import "../src/core/LivenessMonitor.sol";
import "../src/core/RewardPool.sol";
import "../src/TokamakOracleNetwork.sol";
import "../src/core/OracleBattle.sol";

/// @title Deploy — Deploy all Tokamak Oracle Network contracts
contract Deploy is Script {
    function run() external {
        uint256 deployerKey = vm.envOr("PRIVATE_KEY", uint256(0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80));
        vm.startBroadcast(deployerKey);

        // 1. Deploy MockTON
        MockTON ton = new MockTON();
        console.log("MockTON:", address(ton));

        // 2. Deploy IdentityRegistry
        IdentityRegistry identityRegistry = new IdentityRegistry();
        console.log("IdentityRegistry:", address(identityRegistry));

        // 3. Deploy RewardPool
        RewardPool rewardPool = new RewardPool(address(ton), address(identityRegistry));
        console.log("RewardPool:", address(rewardPool));

        // 4. Deploy StakingManager
        StakingManager stakingManager = new StakingManager(address(ton), address(identityRegistry));
        console.log("StakingManager:", address(stakingManager));

        // 5. Deploy OracleRequestManager
        OracleRequestManager oracleRequestManager = new OracleRequestManager(
            address(stakingManager),
            address(identityRegistry),
            address(ton),
            address(rewardPool)
        );
        console.log("OracleRequestManager:", address(oracleRequestManager));

        // 6. Deploy OracleBattle
        OracleBattle oracleBattle = new OracleBattle(
            address(ton),
            address(oracleRequestManager),
            address(rewardPool)
        );
        console.log("OracleBattle:", address(oracleBattle));

        // 7. Deploy DisputeResolution
        DisputeResolution disputeResolution = new DisputeResolution(
            address(ton),
            address(stakingManager),
            address(identityRegistry),
            address(rewardPool),
            address(oracleRequestManager)
        );
        console.log("DisputeResolution:", address(disputeResolution));

        // 8. Deploy LivenessMonitor
        LivenessMonitor livenessMonitor = new LivenessMonitor(
            address(ton),
            address(stakingManager),
            address(identityRegistry),
            address(rewardPool)
        );
        console.log("LivenessMonitor:", address(livenessMonitor));

        // 9. Deploy TokamakOracleNetwork (router)
        TokamakOracleNetwork network = new TokamakOracleNetwork(
            address(identityRegistry),
            address(stakingManager),
            address(oracleRequestManager),
            address(disputeResolution),
            address(livenessMonitor),
            address(rewardPool)
        );
        console.log("TokamakOracleNetwork:", address(network));

        // 10. Deploy MockCallbackReceiver (local testing)
        MockCallbackReceiver mockCallbackReceiver = new MockCallbackReceiver();
        console.log("MockCallbackReceiver:", address(mockCallbackReceiver));

        // --- Configure permissions ---

        // OracleRequestManager ↔ DisputeResolution
        oracleRequestManager.setDisputeResolution(address(disputeResolution));

        // StakingManager: authorize slashers
        stakingManager.setAuthorizedSlasher(address(disputeResolution), true);
        stakingManager.setAuthorizedSlasher(address(livenessMonitor), true);

        // RewardPool: authorize depositors
        rewardPool.setAuthorizedDepositor(address(disputeResolution), true);
        rewardPool.setAuthorizedDepositor(address(livenessMonitor), true);
        rewardPool.setAuthorizedDepositor(address(oracleRequestManager), true);
        rewardPool.setAuthorizedDepositor(address(oracleBattle), true);

        // LivenessMonitor: authorize OracleRequestManager to record activity
        livenessMonitor.setAuthorizedCaller(address(oracleRequestManager), true);
        oracleRequestManager.setLivenessMonitor(address(livenessMonitor));

        vm.stopBroadcast();

        console.log("--- Deployment complete ---");
    }
}
