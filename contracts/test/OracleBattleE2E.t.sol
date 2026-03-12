// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Test.sol";
import "../src/core/OracleBattle.sol";
import "../src/mocks/MockTON.sol";
import "./helpers/TestSetup.sol";
import "../src/libraries/JudgmentVerifier.sol";
import "@openzeppelin/contracts/utils/cryptography/MessageHashUtils.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/IERC20Permit.sol";

/// @title OracleBattleE2E — End-to-End Oracle Battle Test
/// @dev Tests complete battle workflow with multiple participants, signatures, oracle execution
contract OracleBattleE2ETest is Test, TestSetup {
    OracleBattle public oracleBattle;

    // Test participants (4 players + 1 creator)
    uint256 internal constant CREATOR_KEY = 0xc7ea707;
    uint256 internal constant ALICE_KEY = 0xa11ce;
    uint256 internal constant BOB_KEY = 0xb0b;
    uint256 internal constant CHARLIE_KEY = 0xc0de;
    uint256 internal constant DAVID_KEY = 0xd00d;

    address internal creator;
    address internal alice;
    address internal bob;
    address internal charlie;
    address internal david;

    // ERC-2612 permit
    bytes32 internal TOKEN_DOMAIN_SEPARATOR;
    bytes32 internal constant PERMIT_TYPEHASH =
        keccak256("Permit(address owner,address spender,uint256 value,uint256 nonce,uint256 deadline)");

    // Game parameters based on current Upbit BTC price
    bytes32 constant GAME_KEY = keccak256("btc-battle-test-game");
    string constant BTC_PROMPT = "Will Upbit BTC price be above 103,042,000 KRW in 5 minutes? (Current: 103,042,000 KRW)";
    uint256 constant BET_AMOUNT = 50 * 10**18; // 50 TON
    uint256 constant TARGET_PRICE = 103042000; // Current BTC price in KRW
    
    // Test timing
    uint256 constant EXECUTE_AT = 1735689600; // Jan 1, 2025 00:00:00
    uint256 constant SIGNATURE_DEADLINE = 1735689000; // 10 minutes before execution
    uint256 constant DISPUTE_WINDOW = 3600; // 1 hour

    event BattleCreated(
        uint256 indexed gameId,
        bytes32 indexed gameKey,
        address indexed creator,
        string prompt,
        uint256 executeAt,
        uint256 betAmount,
        uint256 participantCount
    );

    event BattleCompleted(
        uint256 indexed gameId,
        bytes32 indexed gameKey,
        string result,
        uint256 winnerCount,
        uint256 rewardPerWinner
    );

    function setUp() public override {
        super.setUp();

        // Generate participant addresses
        creator = vm.addr(CREATOR_KEY);
        alice = vm.addr(ALICE_KEY);
        bob = vm.addr(BOB_KEY);
        charlie = vm.addr(CHARLIE_KEY);
        david = vm.addr(DAVID_KEY);

        // Deploy OracleBattle
        oracleBattle = new OracleBattle(
            address(ton),
            address(oracleRequestManager),
            address(rewardPool)
        );

        TOKEN_DOMAIN_SEPARATOR = IERC20Permit(address(ton)).DOMAIN_SEPARATOR();

        // Authorize OracleBattle as depositor on RewardPool
        rewardPool.setAuthorizedDepositor(address(oracleBattle), true);

        // Setup participants with tokens (no approve — using permit)
        _setupParticipant(creator, CREATOR_KEY, "creator");
        _setupParticipant(alice, ALICE_KEY, "alice");
        _setupParticipant(bob, BOB_KEY, "bob");
        _setupParticipant(charlie, CHARLIE_KEY, "charlie");
        _setupParticipant(david, DAVID_KEY, "david");

        // Setup agents for oracle functionality
        _setupFiveAgents();

        console.log("=== Oracle Battle E2E Test Setup Complete ===");
        console.log("BTC Target Price: %d KRW", TARGET_PRICE);
        console.log("Game Prompt: %s", BTC_PROMPT);
        console.log("Participants: Creator + 4 players");
        console.log("Bet Amount: %d TON per player", BET_AMOUNT / 1e18);
    }

    function test_completeBattleWorkflow() public {
        console.log("\n>>> Starting Complete Oracle Battle E2E Test");

        // Step 1: Create battle parameters
        IOracleBattle.BattleParams memory battleParams = _createBattleParams();
        
        // Step 2: Collect participant signatures + permits (off-chain simulation)
        (
            IOracleBattle.BattleParticipation[] memory participations,
            bytes[] memory signatures,
            IOracleBattle.PermitSignature[] memory permits
        ) = _collectParticipantSignatures();

        // Step 3: Creator starts the battle (on-chain)
        uint256 gameId = _creatorStartsBattle(battleParams, participations, signatures, permits);

        // Step 4: Simulate oracle execution
        string memory oracleResult = _simulateOracleExecution(gameId);

        // Step 5: Distribute rewards and verify results
        _distributeAndVerifyRewards(gameId, oracleResult, participations);

        console.log("\n>>> Complete Oracle Battle E2E Test PASSED");
    }

    function test_battleWithAllUPPredictions() public {
        console.log("\n>>> Testing Battle: All participants predict UP");
        
        // Create battle with all UP predictions
        IOracleBattle.BattleParams memory battleParams = _createBattleParams();
        (
            IOracleBattle.BattleParticipation[] memory participations,
            bytes[] memory signatures,
            IOracleBattle.PermitSignature[] memory permits
        ) = _collectUniformSignatures(true); // All predict UP

        uint256 gameId = _creatorStartsBattle(battleParams, participations, signatures, permits);
        
        // Simulate UP result (all win)
        string memory result = _simulateOracleResult(gameId, "UP");
        _distributeAndVerifyRewards(gameId, result, participations);
        
        console.log(">>> All-UP prediction test PASSED");
    }

    function test_battleWithAllDOWNPredictions() public {
        console.log("\n>>> Testing Battle: All participants predict DOWN");
        
        IOracleBattle.BattleParams memory battleParams = _createBattleParams();
        (
            IOracleBattle.BattleParticipation[] memory participations,
            bytes[] memory signatures,
            IOracleBattle.PermitSignature[] memory permits
        ) = _collectUniformSignatures(false); // All predict DOWN

        uint256 gameId = _creatorStartsBattle(battleParams, participations, signatures, permits);
        
        // Simulate DOWN result (all win)
        string memory result = _simulateOracleResult(gameId, "DOWN");
        _distributeAndVerifyRewards(gameId, result, participations);
        
        console.log(">>> All-DOWN prediction test PASSED");
    }

    // ═══════════════════════════════════════════════════════════════════
    // HELPER FUNCTIONS
    // ═══════════════════════════════════════════════════════════════════

    function _setupParticipant(address participant, uint256 privateKey, string memory name) internal {
        // Mint tokens for participation (no approve — using permit)
        ton.mint(participant, 1000 * 10**18);
        console.log("Setup participant %s: %s", name, participant);
    }



    function _createBattleParams() internal view returns (IOracleBattle.BattleParams memory) {
        return IOracleBattle.BattleParams({
            gameKey: GAME_KEY,
            prompt: BTC_PROMPT,
            executeAt: EXECUTE_AT,
            betAmount: BET_AMOUNT,
            responseFormat: IOracleRequestManager.ResponseFormat.UpDown, // UP/DOWN for price prediction
            deadline: SIGNATURE_DEADLINE,
            disputeWindow: DISPUTE_WINDOW
        });
    }

    function _collectParticipantSignatures() 
        internal 
        view 
        returns (
            IOracleBattle.BattleParticipation[] memory participations,
            bytes[] memory signatures,
            IOracleBattle.PermitSignature[] memory permits
        ) 
    {
        console.log("\n>>> Collecting participant signatures + permits...");
        
        participations = new IOracleBattle.BattleParticipation[](4);
        signatures = new bytes[](4);
        permits = new IOracleBattle.PermitSignature[](4);

        address[] memory addrs = new address[](4);
        uint256[] memory keys = new uint256[](4);
        bool[] memory preds = new bool[](4);
        addrs[0] = alice;   keys[0] = ALICE_KEY;   preds[0] = true;   // UP
        addrs[1] = bob;     keys[1] = BOB_KEY;     preds[1] = false;  // DOWN
        addrs[2] = charlie; keys[2] = CHARLIE_KEY; preds[2] = true;   // UP
        addrs[3] = david;   keys[3] = DAVID_KEY;   preds[3] = false;  // DOWN

        for (uint256 i = 0; i < 4; i++) {
            participations[i] = IOracleBattle.BattleParticipation({
                gameKey: GAME_KEY,
                participant: addrs[i],
                prediction: preds[i],
                nonce: oracleBattle.getNonce(addrs[i]),
                deadline: SIGNATURE_DEADLINE
            });
            signatures[i] = _signParticipation(participations[i], keys[i]);
            permits[i] = _signPermit(keys[i], addrs[i], address(oracleBattle), BET_AMOUNT, SIGNATURE_DEADLINE);
        }

        console.log("All signatures + permits collected: 2 UP, 2 DOWN");
    }

    function _collectUniformSignatures(bool prediction) 
        internal 
        view 
        returns (
            IOracleBattle.BattleParticipation[] memory participations,
            bytes[] memory signatures,
            IOracleBattle.PermitSignature[] memory permits
        ) 
    {
        participations = new IOracleBattle.BattleParticipation[](4);
        signatures = new bytes[](4);
        permits = new IOracleBattle.PermitSignature[](4);

        address[] memory participants = new address[](4);
        uint256[] memory privateKeys = new uint256[](4);
        participants[0] = alice; privateKeys[0] = ALICE_KEY;
        participants[1] = bob; privateKeys[1] = BOB_KEY;
        participants[2] = charlie; privateKeys[2] = CHARLIE_KEY;
        participants[3] = david; privateKeys[3] = DAVID_KEY;

        for (uint256 i = 0; i < 4; i++) {
            participations[i] = IOracleBattle.BattleParticipation({
                gameKey: GAME_KEY,
                participant: participants[i],
                prediction: prediction,
                nonce: oracleBattle.getNonce(participants[i]),
                deadline: SIGNATURE_DEADLINE
            });
            signatures[i] = _signParticipation(participations[i], privateKeys[i]);
            permits[i] = _signPermit(privateKeys[i], participants[i], address(oracleBattle), BET_AMOUNT, SIGNATURE_DEADLINE);
        }
    }

    function _creatorStartsBattle(
        IOracleBattle.BattleParams memory battleParams,
        IOracleBattle.BattleParticipation[] memory participations,
        bytes[] memory signatures,
        IOracleBattle.PermitSignature[] memory permits
    ) internal returns (uint256 gameId) {
        console.log("\n>>> Creator starting battle on-chain...");
        
        // Creator needs extra tokens for oracle registration fee (10 TON)
        ton.mint(creator, 200 * 10**18);
        vm.prank(creator);
        ton.approve(address(oracleBattle), type(uint256).max);

        // Calculate expected total escrow
        uint256 expectedEscrow = BET_AMOUNT * participations.length;
        
        // Record initial balances
        uint256 creatorBalanceBefore = ton.balanceOf(creator);
        uint256 contractBalanceBefore = ton.balanceOf(address(oracleBattle));
        
        // Expect BattleCreated event
        vm.expectEmit(true, true, true, true);
        emit BattleCreated(1, GAME_KEY, creator, BTC_PROMPT, EXECUTE_AT, BET_AMOUNT, participations.length);

        // Creator starts the battle
        vm.prank(creator);
        gameId = oracleBattle.createAndStartBattle(battleParams, participations, signatures, permits);

        // Verify game creation
        IOracleBattle.BattleGame memory game = oracleBattle.getBattleGame(gameId);
        assertEq(game.gameKey, GAME_KEY);
        assertEq(game.creator, creator);
        assertEq(game.participants.length, participations.length);
        assertEq(uint8(game.status), uint8(IOracleBattle.BattleStatus.InProgress));
        assertTrue(game.oracleRequestId >= 0);

        // Verify token transfers
        uint256 creatorBalanceAfter = ton.balanceOf(creator);
        uint256 contractBalanceAfter = ton.balanceOf(address(oracleBattle));
        
        // Creator shouldn't lose tokens since oracle fee is deducted from escrow
        assertEq(creatorBalanceBefore, creatorBalanceAfter);
        
        // Contract received participant bets minus oracle fee (which was sent to RewardPool)
        uint256 oracleFee = 10 * 10**18;
        assertEq(contractBalanceAfter - contractBalanceBefore, expectedEscrow - oracleFee);

        console.log("Battle created successfully!");
        console.log("Game ID: %d", gameId);
        console.log("Oracle Request ID: %d", game.oracleRequestId);
        console.log("Participants: %d", game.participants.length);
        console.log("Total escrow: %d TON", (expectedEscrow - 10 * 10**18) / 1e18);
    }

    function _simulateOracleExecution(uint256 gameId) internal returns (string memory result) {
        console.log("\n>>> Simulating oracle execution...");
        
        IOracleBattle.BattleGame memory game = oracleBattle.getBattleGame(gameId);
        
        // Simulate time passing to execution time
        vm.warp(EXECUTE_AT + 300); // 5 minutes after execution time

        // Simulate oracle result: UP (price went above 103,042,000)
        // In real scenario, this would come from actual Upbit API
        result = "UP"; // Simulated result

        return _simulateOracleResult(gameId, result);
    }

    function _simulateOracleResult(uint256 gameId, string memory result) internal returns (string memory) {
        console.log("\n>>> Oracle submitting result: %s", result);
        
        IOracleBattle.BattleGame memory game = oracleBattle.getBattleGame(gameId);

        // Ensure we are past the oracle request startTime so submitResult doesn't revert with "too early"
        IOracleRequestManager.OracleRequest memory req = oracleRequestManager.getRequest(game.oracleRequestId);
        if (block.timestamp < req.startTime) {
            vm.warp(req.startTime + 1);
        }
        
        // Create valid judgments from our 3 agents
        IOracleRequestManager.Judgment[] memory judgments = new IOracleRequestManager.Judgment[](3);
        bytes memory resultBytes = abi.encode(result); // ABI encode the string
        bytes32 resultHash = JudgmentVerifier.computeResultHash(game.oracleRequestId, resultBytes);

        judgments[0] = IOracleRequestManager.Judgment({
            requestId: game.oracleRequestId,
            agentId: agentAId,
            resultHash: resultHash,
            signature: _signJudgment(AGENT_A_KEY, game.oracleRequestId, resultHash)
        });

        judgments[1] = IOracleRequestManager.Judgment({
            requestId: game.oracleRequestId,
            agentId: agentBId,
            resultHash: resultHash,
            signature: _signJudgment(AGENT_B_KEY, game.oracleRequestId, resultHash)
        });

        judgments[2] = IOracleRequestManager.Judgment({
            requestId: game.oracleRequestId,
            agentId: agentCId,
            resultHash: resultHash,
            signature: _signJudgment(AGENT_C_KEY, game.oracleRequestId, resultHash)
        });

        // Submit result through oracle system
        vm.prank(agentA); // Agent A submits the result
        oracleRequestManager.submitResult(game.oracleRequestId, resultHash, resultBytes, judgments);

        // Fast forward past dispute window
        vm.warp(block.timestamp + DISPUTE_WINDOW + 1);

        // Finalize the result
        oracleRequestManager.finalizeResult(game.oracleRequestId);

        console.log("Oracle result finalized: %s", result);
        return result;
    }

    function _distributeAndVerifyRewards(
        uint256 gameId,
        string memory result,
        IOracleBattle.BattleParticipation[] memory participations
    ) internal {
        console.log("\n>>> Distributing battle rewards...");
        
        // Record balances before distribution
        uint256[] memory balancesBefore = new uint256[](participations.length);
        for (uint256 i = 0; i < participations.length; i++) {
            balancesBefore[i] = ton.balanceOf(participations[i].participant);
        }
        
        // Count expected winners
        uint256 expectedWinners = 0;
        bool isUpResult = keccak256(bytes(result)) == keccak256(bytes("UP"));
        for (uint256 i = 0; i < participations.length; i++) {
            if (participations[i].prediction == isUpResult) {
                expectedWinners++;
            }
        }
        
        console.log("Expected winners: %d", expectedWinners);
        console.log("Result: %s", result);

        // Calculate expected reward per winner
        // Oracle registration fee (10 TON) is deducted from escrow before distribution
        uint256 oracleRegistrationFee = 10 * 10**18;
        uint256 totalEscrow = BET_AMOUNT * participations.length;
        uint256 distributable = totalEscrow - oracleRegistrationFee;
        uint256 treasuryFee = distributable * 10 / 100; // 10%
        uint256 prizePool = distributable - treasuryFee;
        uint256 expectedRewardPerWinner = expectedWinners > 0 ? prizePool / expectedWinners : 0;

        // Distribute rewards
        oracleBattle.distributeBattleRewards(gameId);

        // Verify game state
        IOracleBattle.BattleGame memory game = oracleBattle.getBattleGame(gameId);
        assertEq(uint8(game.status), uint8(IOracleBattle.BattleStatus.Completed));
        assertTrue(game.rewardsDistributed);
        assertEq(keccak256(bytes(game.result)), keccak256(bytes(result)));

        console.log("Prize pool: %d TON", prizePool / 1e18);
        console.log("Reward per winner: %d TON", expectedRewardPerWinner / 1e18);

        // Claim rewards and verify
        for (uint256 i = 0; i < participations.length; i++) {
            address participant = participations[i].participant;
            uint256 pendingRewards = oracleBattle.getPendingRewards(gameId, participant);
            
            if (participations[i].prediction == isUpResult) {
                // Winner should have pending rewards
                assertEq(pendingRewards, expectedRewardPerWinner);
                
                // Claim rewards
                vm.prank(participant);
                oracleBattle.claimBattleRewards(gameId);
                
                // Verify balance increase
                uint256 balanceAfter = ton.balanceOf(participant);
                assertEq(balanceAfter - balancesBefore[i], expectedRewardPerWinner);
                
                console.log("Winner %s claimed %d TON", participant, expectedRewardPerWinner / 1e18);
            } else {
                // Loser should have no pending rewards
                assertEq(pendingRewards, 0);
                console.log("Loser %s gets nothing", participant);
            }
        }

        console.log(">>> Reward distribution verified successfully");
    }

    function _signParticipation(
        IOracleBattle.BattleParticipation memory participation,
        uint256 privateKey
    ) internal view returns (bytes memory) {
        bytes32 structHash = oracleBattle.getBattleParticipationHash(participation);
        bytes32 digest = keccak256(abi.encodePacked("\x19\x01", oracleBattle.DOMAIN_SEPARATOR(), structHash));
        
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(privateKey, digest);
        return abi.encodePacked(r, s, v);
    }

    function _signPermit(
        uint256 ownerPrivateKey,
        address owner,
        address spender,
        uint256 value,
        uint256 deadline
    ) internal view returns (IOracleBattle.PermitSignature memory) {
        uint256 nonce = IERC20Permit(address(ton)).nonces(owner);
        bytes32 structHash = keccak256(abi.encode(
            PERMIT_TYPEHASH,
            owner,
            spender,
            value,
            nonce,
            deadline
        ));
        bytes32 digest = keccak256(abi.encodePacked("\x19\x01", TOKEN_DOMAIN_SEPARATOR, structHash));
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(ownerPrivateKey, digest);
        return IOracleBattle.PermitSignature({ deadline: deadline, v: v, r: r, s: s });
    }
}