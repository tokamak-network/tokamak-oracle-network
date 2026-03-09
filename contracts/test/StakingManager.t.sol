// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "./helpers/TestSetup.sol";

contract StakingManagerTest is TestSetup {
    function setUp() public override {
        super.setUp();
    }

    function test_stakeAndActivate() public {
        uint256 agentId = _registerAndStakeAgent(AGENT_A_KEY);
        (uint256 staked, uint256 slashed, bool active) = stakingManager.getStake(agentId);
        assertEq(staked, STAKE_AMOUNT);
        assertEq(slashed, 0);
        assertTrue(active);
        assertEq(stakingManager.activeAgentCount(), 1);
    }

    function test_stakeInsufficientDoesNotActivate() public {
        vm.startPrank(agentA);
        uint256 agentId = identityRegistry.register("ipfs://test");
        vm.stopPrank();

        uint256 smallAmount = 100 ether; // Less than 1000
        ton.mint(agentA, smallAmount);
        vm.startPrank(agentA);
        ton.approve(address(stakingManager), smallAmount);
        stakingManager.stake(agentId, smallAmount);
        vm.stopPrank();

        (, , bool active) = stakingManager.getStake(agentId);
        assertFalse(active);
    }

    function test_unstakeFlow() public {
        uint256 agentId = _registerAndStakeAgent(AGENT_A_KEY);

        vm.startPrank(agentA);
        stakingManager.requestUnstake(agentId);
        vm.stopPrank();

        // Not active anymore
        assertFalse(stakingManager.isActive(agentId));

        // Cannot unstake before cooldown
        vm.startPrank(agentA);
        vm.expectRevert("cooldown not over");
        stakingManager.unstake(agentId);
        vm.stopPrank();

        // Warp past cooldown
        vm.warp(block.timestamp + 7 days + 1);
        uint256 balBefore = ton.balanceOf(agentA);
        vm.prank(agentA);
        stakingManager.unstake(agentId);

        assertEq(ton.balanceOf(agentA), balBefore + STAKE_AMOUNT);
    }

    function test_multipleAgentsTracking() public {
        _setupFiveAgents();
        assertEq(stakingManager.activeAgentCount(), 5);

        // Verify each agent is active
        for (uint256 i = 0; i < 5; i++) {
            assertTrue(stakingManager.isActive(i));
        }
    }
}
