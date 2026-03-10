// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Test.sol";
import "../src/core/OracleBattle.sol";
import "./helpers/TestSetup.sol";

contract OracleBattleTest is Test, TestSetup {
    OracleBattle public oracleBattle;

    // Test accounts with corresponding private keys
    uint256 internal alicePrivateKey = 0xa11ce;
    uint256 internal bobPrivateKey = 0xb0b;
    uint256 internal charliePrivateKey = 0xc0de;
    address public alice;
    address public bob;
    address public charlie;

    // EIP-712 domain
    bytes32 internal DOMAIN_SEPARATOR;

    // Test game parameters
    bytes32 constant TEST_GAME_KEY = keccak256("test-game-123");
    string constant TEST_PROMPT = "Will BTC price be above $50000 on Dec 1?";
    uint256 constant TEST_BET_AMOUNT = 100 * 10**18; // 100 TON
    uint256 constant TEST_EXECUTE_AT = 1735689600; // Jan 1, 2025

    event BattleCreated(
        uint256 indexed gameId,
        bytes32 indexed gameKey,
        address indexed creator,
        string prompt,
        uint256 executeAt,
        uint256 betAmount,
        uint256 participantCount
    );

    function setUp() public override {
        super.setUp();

        // Generate test addresses from private keys
        alice = vm.addr(alicePrivateKey);
        bob = vm.addr(bobPrivateKey);
        charlie = vm.addr(charliePrivateKey);

        // Deploy OracleBattle
        oracleBattle = new OracleBattle(
            address(ton),
            address(oracleRequestManager),
            address(rewardPool)
        );

        DOMAIN_SEPARATOR = oracleBattle.DOMAIN_SEPARATOR();

        // Mint tokens for test accounts
        ton.mint(alice, 1000 * 10**18);
        ton.mint(bob, 1000 * 10**18);
        ton.mint(charlie, 1000 * 10**18);

        // Approve OracleBattle to spend tokens
        vm.prank(alice);
        ton.approve(address(oracleBattle), type(uint256).max);
        
        vm.prank(bob);
        ton.approve(address(oracleBattle), type(uint256).max);
        
        vm.prank(charlie);
        ton.approve(address(oracleBattle), type(uint256).max);

        // Register and stake agents (required for oracle requests)
        _registerAndStakeAgent(agentA, AGENT_A_KEY, "agent-a");
        _registerAndStakeAgent(agentB, AGENT_B_KEY, "agent-b");
        _registerAndStakeAgent(agentC, AGENT_C_KEY, "agent-c");
    }

    function _registerAndStakeAgent(address wallet, uint256 privateKey, string memory name) internal {
        ton.mint(wallet, STAKE_AMOUNT);
        vm.startPrank(wallet);
        ton.approve(address(stakingManager), STAKE_AMOUNT);
        uint256 agentId = identityRegistry.register(name);
        stakingManager.stake(agentId, STAKE_AMOUNT);
        vm.stopPrank();
    }

    function test_createAndStartBattle_success() public {
        IOracleBattle.BattleParams memory params = IOracleBattle.BattleParams({
            gameKey: TEST_GAME_KEY,
            prompt: TEST_PROMPT,
            executeAt: TEST_EXECUTE_AT,
            betAmount: TEST_BET_AMOUNT,
            responseFormat: IOracleRequestManager.ResponseFormat.YesNo,
            deadline: block.timestamp + 1 hours,
            disputeWindow: 3600
        });

        // Create participations
        IOracleBattle.BattleParticipation[] memory participations = new IOracleBattle.BattleParticipation[](2);
        participations[0] = IOracleBattle.BattleParticipation({
            gameKey: TEST_GAME_KEY,
            participant: alice,
            prediction: true, // YES
            nonce: oracleBattle.getNonce(alice),
            deadline: block.timestamp + 1 hours
        });
        participations[1] = IOracleBattle.BattleParticipation({
            gameKey: TEST_GAME_KEY,
            participant: bob,
            prediction: false, // NO
            nonce: oracleBattle.getNonce(bob),
            deadline: block.timestamp + 1 hours
        });

        // Create signatures
        bytes[] memory signatures = new bytes[](2);
        signatures[0] = _signParticipation(participations[0], alice);
        signatures[1] = _signParticipation(participations[1], bob);

        // Expect BattleCreated event
        vm.expectEmit(true, true, true, true);
        emit BattleCreated(1, TEST_GAME_KEY, address(this), TEST_PROMPT, TEST_EXECUTE_AT, TEST_BET_AMOUNT, 2);

        // Create battle
        uint256 gameId = oracleBattle.createAndStartBattle(params, participations, signatures);

        // Verify game state
        IOracleBattle.BattleGame memory game = oracleBattle.getBattleGame(gameId);
        assertEq(game.gameId, gameId);
        assertEq(game.gameKey, TEST_GAME_KEY);
        assertEq(game.creator, address(this));
        assertEq(game.prompt, TEST_PROMPT);
        assertEq(game.executeAt, TEST_EXECUTE_AT);
        assertEq(game.betAmount, TEST_BET_AMOUNT);
        assertEq(uint8(game.responseFormat), uint8(IOracleRequestManager.ResponseFormat.YesNo));
        assertEq(uint8(game.status), uint8(IOracleBattle.BattleStatus.InProgress));
        assertEq(game.participants.length, 2);
        assertEq(game.participants[0], alice);
        assertEq(game.participants[1], bob);
        assertEq(game.predictions[0], true);
        assertEq(game.predictions[1], false);
        assertEq(game.oracleRequestId, 0); // First request gets ID 0

        // Verify tokens were transferred
        assertEq(ton.balanceOf(alice), 900 * 10**18); // 1000 - 100 (bet)
        assertEq(ton.balanceOf(bob), 900 * 10**18);   // 1000 - 100 (bet)
        assertEq(ton.balanceOf(address(oracleBattle)), 100 * 10**18); // 200 (bets) - 100 (oracle registration fee)
    }

    function test_createAndStartBattle_revert_duplicateGameKey() public {
        IOracleBattle.BattleParams memory params = IOracleBattle.BattleParams({
            gameKey: TEST_GAME_KEY,
            prompt: TEST_PROMPT,
            executeAt: TEST_EXECUTE_AT,
            betAmount: TEST_BET_AMOUNT,
            responseFormat: IOracleRequestManager.ResponseFormat.YesNo,
            deadline: block.timestamp + 1 hours,
            disputeWindow: 3600
        });

        IOracleBattle.BattleParticipation[] memory participations = new IOracleBattle.BattleParticipation[](2);
        participations[0] = IOracleBattle.BattleParticipation({
            gameKey: TEST_GAME_KEY,
            participant: alice,
            prediction: true,
            nonce: oracleBattle.getNonce(alice),
            deadline: block.timestamp + 1 hours
        });
        participations[1] = IOracleBattle.BattleParticipation({
            gameKey: TEST_GAME_KEY,
            participant: bob,
            prediction: false,
            nonce: oracleBattle.getNonce(bob),
            deadline: block.timestamp + 1 hours
        });

        bytes[] memory signatures = new bytes[](2);
        signatures[0] = _signParticipation(participations[0], alice);
        signatures[1] = _signParticipation(participations[1], bob);

        // First creation should succeed
        oracleBattle.createAndStartBattle(params, participations, signatures);

        // Second creation with same game key should fail
        participations[0].nonce = oracleBattle.getNonce(alice);
        participations[1].nonce = oracleBattle.getNonce(bob);
        signatures[0] = _signParticipation(participations[0], alice);
        signatures[1] = _signParticipation(participations[1], bob);

        vm.expectRevert("game key already used");
        oracleBattle.createAndStartBattle(params, participations, signatures);
    }

    function test_createAndStartBattle_revert_invalidSignature() public {
        IOracleBattle.BattleParams memory params = IOracleBattle.BattleParams({
            gameKey: TEST_GAME_KEY,
            prompt: TEST_PROMPT,
            executeAt: TEST_EXECUTE_AT,
            betAmount: TEST_BET_AMOUNT,
            responseFormat: IOracleRequestManager.ResponseFormat.YesNo,
            deadline: block.timestamp + 1 hours,
            disputeWindow: 3600
        });

        IOracleBattle.BattleParticipation[] memory participations = new IOracleBattle.BattleParticipation[](2);
        participations[0] = IOracleBattle.BattleParticipation({
            gameKey: TEST_GAME_KEY,
            participant: alice,
            prediction: true,
            nonce: oracleBattle.getNonce(alice),
            deadline: block.timestamp + 1 hours
        });
        participations[1] = IOracleBattle.BattleParticipation({
            gameKey: TEST_GAME_KEY,
            participant: bob,
            prediction: false,
            nonce: oracleBattle.getNonce(bob),
            deadline: block.timestamp + 1 hours
        });

        bytes[] memory signatures = new bytes[](2);
        signatures[0] = _signParticipation(participations[0], alice);
        signatures[1] = hex"0000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000"; // Invalid 65-byte signature

        vm.expectRevert();
        oracleBattle.createAndStartBattle(params, participations, signatures);
    }

    function test_isWinningPrediction() public {
        assertTrue(oracleBattle.isWinningPrediction("YES", true));
        assertTrue(oracleBattle.isWinningPrediction("UP", true));
        assertFalse(oracleBattle.isWinningPrediction("NO", true));
        assertFalse(oracleBattle.isWinningPrediction("DOWN", true));

        assertTrue(oracleBattle.isWinningPrediction("NO", false));
        assertTrue(oracleBattle.isWinningPrediction("DOWN", false));
        assertFalse(oracleBattle.isWinningPrediction("YES", false));
        assertFalse(oracleBattle.isWinningPrediction("UP", false));
    }

    // Helper function to sign a participation
    function _signParticipation(
        IOracleBattle.BattleParticipation memory participation,
        address signer
    ) internal view returns (bytes memory) {
        bytes32 structHash = oracleBattle.getBattleParticipationHash(participation);
        bytes32 digest = keccak256(abi.encodePacked("\x19\x01", DOMAIN_SEPARATOR, structHash));
        
        uint256 privateKey;
        if (signer == alice) privateKey = alicePrivateKey;
        else if (signer == bob) privateKey = bobPrivateKey;
        else if (signer == charlie) privateKey = charliePrivateKey;
        else revert("Unknown signer");

        (uint8 v, bytes32 r, bytes32 s) = vm.sign(privateKey, digest);
        return abi.encodePacked(r, s, v);
    }
}