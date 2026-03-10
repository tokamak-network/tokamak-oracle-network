// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Test.sol";
import "../src/core/OracleRequestManager.sol";
import "../src/core/StakingManager.sol";
import "../src/core/RewardPool.sol";
import "../src/erc8004/IdentityRegistry.sol";
import "../src/mocks/MockTON.sol";

contract CreateRequestTest is Test {
    OracleRequestManager oracleRequestManager;
    StakingManager stakingManager;
    IdentityRegistry identityRegistry;
    RewardPool rewardPool;
    MockTON ton;

    address user = address(0x123);
    uint256 REGISTRATION_FEE = 100 * 10**18;

    function setUp() public {
        ton = new MockTON();
        identityRegistry = new IdentityRegistry();
        rewardPool = new RewardPool(address(ton), address(identityRegistry));
        stakingManager = new StakingManager(address(ton), address(identityRegistry));
        oracleRequestManager = new OracleRequestManager(
            address(stakingManager),
            address(identityRegistry),
            address(ton),
            address(rewardPool)
        );
        rewardPool.setAuthorizedDepositor(address(oracleRequestManager), true);

        // 에이전트 등록 및 스테이킹 (쿼럼 조건을 맞추기 위함)
        for (uint256 i = 1; i <= 5; i++) {
            address agent = address(uint160(i));
            vm.startPrank(agent);
            uint256 id = identityRegistry.register("ipfs://test");
            ton.mint(agent, 1000 ether);
            ton.approve(address(stakingManager), 1000 ether);
            stakingManager.stake(id, 1000 ether);
            vm.stopPrank();
        }
    }

    function test_createRequest_success() public {
        // 1. 사용자에게 TON 지급
        ton.mint(user, REGISTRATION_FEE);
        
        vm.startPrank(user);
        
        // 2. Approve
        ton.approve(address(oracleRequestManager), REGISTRATION_FEE);
        
        // 3. Create Request
        uint256 requestId = oracleRequestManager.createRequest(
            "ipfs://test",
            keccak256("query"),
            IOracleRequestManager.ResponseFormat.YesNo,
            4,
            block.timestamp + 300,
            block.timestamp + 600,
            60
        );

        vm.stopPrank();

        // 검증
        assertEq(requestId, 0);
        // Fee goes to treasury via RewardPool, not stays in OracleRequestManager
        assertEq(ton.balanceOf(address(oracleRequestManager)), 0);
        assertEq(rewardPool.pendingTreasuryReward(), REGISTRATION_FEE);
        assertEq(oracleRequestManager.totalRequests(), 1);
        
        IOracleRequestManager.OracleRequest memory req = oracleRequestManager.getRequest(0);
        assertEq(req.requester, user);
    }
}
