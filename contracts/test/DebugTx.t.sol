// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Test.sol";
import "../src/core/OracleRequestManager.sol";
import "../src/core/StakingManager.sol";
import "../src/core/RewardPool.sol";
import "../src/erc8004/IdentityRegistry.sol";
import "../src/mocks/MockTON.sol";

contract DebugTxTest is Test {
    OracleRequestManager oracleRequestManager;
    StakingManager stakingManager;
    IdentityRegistry identityRegistry;
    RewardPool rewardPool;
    MockTON ton;

    address requester = address(0xABC);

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

        // Setup agents to meet quorum of 4
        for (uint256 i = 1; i <= 4; i++) {
            address agent = address(uint160(i + 100));
            vm.startPrank(agent);
            uint256 id = identityRegistry.register("ipfs://agent");
            ton.mint(agent, 1000 ether);
            ton.approve(address(stakingManager), 1000 ether);
            stakingManager.stake(id, 1000 ether);
            vm.stopPrank();
        }
    }

    /// @dev Debug-only test with hardcoded calldata — skip in regular runs
    function test_debug_provided_calldata() public {
        vm.skip(true);
        // Prepare requester
        ton.mint(requester, 100 ether);
        vm.startPrank(requester);
        ton.approve(address(oracleRequestManager), 100 ether);

        // This is the calldata provided by the user (minus the selector)
        bytes memory data = hex"0000000000000000000000000000000000000000000000000000000000000100ef61ebfdd7c990b0dcdc9619a09e61fb5b340c86efd396fa874a23db6af3e787000000000000000000000000000000000000000000000000000000000000000100000000000000000000000000000000000000000000000000000000000000040000000000000000000000000000000000000000000000000000000069adc0280000000000000000000000000000000000000000000000000000000069adc0a0000000000000000000000000000000000000000000000000000000000000003c000000000000000000000000000000000000000000000000000000000000012c00000000000000000000000000000000000000000000000000000000000001b67b22707265736574223a2275706269742d63616e646c65222c226d61726b6574223a224b52572d425443222c22756e6974223a352c2274617267657454696d65223a22323032362d30332d30385431383a33303a30302e3030305a222c227461726765745072696365223a302c2275736550726576696f7573436c6f73654173546172676574223a747275652c22726573706f6e7365466f726d6174223a2255505f444f574e222c22696e737472756374696f6e223a2246657463682074686520557062697420352d6d696e7574652063616e646c6520666f72204b52572d42544320636c6f73696e6720617420323032362d30332d30385431383a33303a30302e3030305a2e20436f6d706172652069747320636c6f736520707269636520616761696e73742074686520636c6f7365207072696365206f662074686520696d6d6564696174656c792050524556494f55532063616e646c652e2049662069742069732067726561746572207468616e206f7220657175616c20746f207468652070726576696f757320636c6f73652c20616e737765722055502e204f74686572776973652c20616e7377657220444f574e2e227d00000000000000000000";

        // Try to call createRequest with the raw data
        (bool success, bytes memory reason) = address(oracleRequestManager).call(abi.encodePacked(hex"8860efd7", data));
        
        if (!success) {
            emit log_named_bytes("Revert reason", reason);
        }
        assertTrue(success, "Transaction should have succeeded");
    }
}
