// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Test.sol";
import "../../src/mocks/MockTON.sol";
import "../../src/erc8004/IdentityRegistry.sol";
import "../../src/core/StakingManager.sol";
import "../../src/core/OracleRequestManager.sol";
import "../../src/core/DisputeResolution.sol";
import "../../src/core/LivenessMonitor.sol";
import "../../src/core/RewardPool.sol";
import "../../src/libraries/JudgmentVerifier.sol";

/// @title TestSetup — Common test infrastructure
abstract contract TestSetup is Test {
    MockTON public ton;
    IdentityRegistry public identityRegistry;
    StakingManager public stakingManager;
    OracleRequestManager public oracleRequestManager;
    DisputeResolution public disputeResolution;
    LivenessMonitor public livenessMonitor;
    RewardPool public rewardPool;

    // Test accounts
    uint256 internal constant AGENT_A_KEY = 0xa1;
    uint256 internal constant AGENT_B_KEY = 0xb2;
    uint256 internal constant AGENT_C_KEY = 0xc3;
    uint256 internal constant AGENT_D_KEY = 0xd4;
    uint256 internal constant AGENT_E_KEY = 0xe5;

    address internal agentA;
    address internal agentB;
    address internal agentC;
    address internal agentD;
    address internal agentE;

    uint256 internal agentAId;
    uint256 internal agentBId;
    uint256 internal agentCId;
    uint256 internal agentDId;
    uint256 internal agentEId;

    uint256 internal constant STAKE_AMOUNT = 1000 ether;

    function setUp() public virtual {
        agentA = vm.addr(AGENT_A_KEY);
        agentB = vm.addr(AGENT_B_KEY);
        agentC = vm.addr(AGENT_C_KEY);
        agentD = vm.addr(AGENT_D_KEY);
        agentE = vm.addr(AGENT_E_KEY);

        // Deploy contracts
        ton = new MockTON();
        identityRegistry = new IdentityRegistry();
        rewardPool = new RewardPool(address(ton), address(identityRegistry));
        stakingManager = new StakingManager(address(ton), address(identityRegistry));
        oracleRequestManager = new OracleRequestManager(address(stakingManager), address(identityRegistry), address(ton), address(rewardPool));
        disputeResolution = new DisputeResolution(
            address(ton), address(stakingManager), address(identityRegistry), address(rewardPool), address(oracleRequestManager)
        );
        livenessMonitor = new LivenessMonitor(
            address(ton), address(stakingManager), address(identityRegistry), address(rewardPool)
        );

        // Configure permissions
        oracleRequestManager.setDisputeResolution(address(disputeResolution));
        stakingManager.setAuthorizedSlasher(address(disputeResolution), true);
        stakingManager.setAuthorizedSlasher(address(livenessMonitor), true);
        rewardPool.setAuthorizedDepositor(address(oracleRequestManager), true);
        rewardPool.setAuthorizedDepositor(address(disputeResolution), true);
        rewardPool.setAuthorizedDepositor(address(livenessMonitor), true);
        livenessMonitor.setAuthorizedCaller(address(oracleRequestManager), true);
    }

    /// @notice Register and stake an agent
    function _registerAndStakeAgent(uint256 privateKey) internal returns (uint256 agentId) {
        address wallet = vm.addr(privateKey);
        vm.startPrank(wallet);
        agentId = identityRegistry.register("ipfs://test");
        vm.stopPrank();

        // Mint and stake
        ton.mint(wallet, STAKE_AMOUNT);
        vm.startPrank(wallet);
        ton.approve(address(stakingManager), STAKE_AMOUNT);
        stakingManager.stake(agentId, STAKE_AMOUNT);
        vm.stopPrank();
    }

    /// @notice Setup 5 agents
    function _setupFiveAgents() internal {
        agentAId = _registerAndStakeAgent(AGENT_A_KEY);
        agentBId = _registerAndStakeAgent(AGENT_B_KEY);
        agentCId = _registerAndStakeAgent(AGENT_C_KEY);
        agentDId = _registerAndStakeAgent(AGENT_D_KEY);
        agentEId = _registerAndStakeAgent(AGENT_E_KEY);
    }

    /// @notice Sign a judgment
    function _signJudgment(uint256 privateKey, uint256 requestId, bytes32 resultHash)
        internal
        pure
        returns (bytes memory)
    {
        bytes32 message = JudgmentVerifier.computeJudgmentMessage(requestId, resultHash);
        bytes32 ethSignedMessage = MessageHashUtils.toEthSignedMessageHash(message);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(privateKey, ethSignedMessage);
        return abi.encodePacked(r, s, v);
    }

    /// @notice Sign a vote
    function _signVote(uint256 privateKey, uint256 disputeId, bool support)
        internal
        pure
        returns (bytes memory)
    {
        bytes32 message = JudgmentVerifier.computeVoteMessage(disputeId, support);
        bytes32 ethSignedMessage = MessageHashUtils.toEthSignedMessageHash(message);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(privateKey, ethSignedMessage);
        return abi.encodePacked(r, s, v);
    }

    /// @notice Sign a dissent
    function _signDissent(uint256 privateKey, uint256 requestId, bytes32 challengerResultHash)
        internal
        pure
        returns (bytes memory)
    {
        bytes32 message = JudgmentVerifier.computeDissentMessage(requestId, challengerResultHash);
        bytes32 ethSignedMessage = MessageHashUtils.toEthSignedMessageHash(message);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(privateKey, ethSignedMessage);
        return abi.encodePacked(r, s, v);
    }
}
