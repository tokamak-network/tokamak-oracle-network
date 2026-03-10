// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "./helpers/TestSetup.sol";
import "../src/interfaces/ITokamakOracleCallback.sol";

/// @dev Mock callback for integration tests
contract IntegrationCallbackTarget is ITokamakOracleCallback {
    uint256 public lastRequestId;
    bytes public lastResult;
    uint256 public callCount;

    function tokamakOracleCallback(uint256 requestId, bytes calldata result) external override {
        lastRequestId = requestId;
        lastResult = result;
        callCount++;
    }
}

/// @title IntegrationTest — Full oracle lifecycle: request → judgment → dispute → vote → resolve
contract IntegrationTest is TestSetup {
    function setUp() public override {
        super.setUp();
        _setupFiveAgents();
    }

    /// @notice Test Path A: Normal finalization (no dispute)
    function test_normalFinalization() public {
        // 1. Create request
        uint256 requestId = _createTestRequest();

        // 2. Submit result with quorum of 4
        bytes memory result = abi.encode("YES");
        bytes32 resultHash = JudgmentVerifier.computeResultHash(requestId, result);
        IOracleRequestManager.Judgment[] memory judgments = _buildJudgments(requestId, resultHash);

        vm.prank(agentA);
        oracleRequestManager.submitResult(requestId, resultHash, result, judgments);

        // 3. Warp past dispute window
        vm.warp(block.timestamp + 3601);

        // 4. Finalize
        oracleRequestManager.finalizeResult(requestId);

        // 5. Verify
        IOracleRequestManager.OracleRequest memory req = oracleRequestManager.getRequest(requestId);
        assertTrue(req.status == IOracleRequestManager.RequestStatus.Finalized);

        (bytes32 finalHash, bytes memory finalResult,,) = oracleRequestManager.getSubmittedResult(requestId);
        assertEq(finalHash, resultHash);
        assertEq(keccak256(finalResult), keccak256(result));
    }

    /// @notice Test Path B: Dispute → Original wins → Challenger slashed
    function test_disputeOriginalWins() public {
        // 1. Create and submit result
        uint256 requestId = _createTestRequest();
        bytes memory result = abi.encode("YES");
        bytes32 resultHash = JudgmentVerifier.computeResultHash(requestId, result);
        IOracleRequestManager.Judgment[] memory judgments = _buildJudgments(requestId, resultHash);
        vm.prank(agentA);
        oracleRequestManager.submitResult(requestId, resultHash, result, judgments);

        // 2. Agent E submits dissent
        bytes memory challengerResult = abi.encode("NO");
        bytes32 challengerResultHash = JudgmentVerifier.computeResultHash(requestId, challengerResult);
        bytes memory dissentSig = _signDissent(AGENT_E_KEY, requestId, challengerResultHash);

        vm.prank(agentE);
        disputeResolution.submitDissent(requestId, challengerResultHash, challengerResult, dissentSig);

        // Request should now be Disputed
        IOracleRequestManager.OracleRequest memory req = oracleRequestManager.getRequest(requestId);
        assertTrue(req.status == IOracleRequestManager.RequestStatus.Disputed);

        // 3. All agents vote
        uint256 disputeId = disputeResolution.getDisputeByRequest(requestId);

        // A, B, C, D vote for original (true)
        vm.prank(agentA);
        disputeResolution.vote(disputeId, true, _signVote(AGENT_A_KEY, disputeId, true));
        vm.prank(agentB);
        disputeResolution.vote(disputeId, true, _signVote(AGENT_B_KEY, disputeId, true));
        vm.prank(agentC);
        disputeResolution.vote(disputeId, true, _signVote(AGENT_C_KEY, disputeId, true));
        vm.prank(agentD);
        disputeResolution.vote(disputeId, true, _signVote(AGENT_D_KEY, disputeId, true));

        // E votes for challenger (false)
        vm.prank(agentE);
        disputeResolution.vote(disputeId, false, _signVote(AGENT_E_KEY, disputeId, false));

        // Check tally
        (uint256 forOrig, uint256 forChall,) = disputeResolution.getVoteTally(disputeId);
        assertEq(forOrig, 4);
        assertEq(forChall, 1);

        // 4. Warp past voting period and resolve
        vm.warp(block.timestamp + 31 minutes);
        disputeResolution.resolveDispute(disputeId);

        // 5. Verify dispute outcome
        IDisputeResolution.Dispute memory d = disputeResolution.getDispute(disputeId);
        assertTrue(d.status == IDisputeResolution.DisputeStatus.OriginalWins);

        // 6. Verify Agent E was slashed
        (uint256 staked,, bool active) = stakingManager.getStake(agentEId);
        assertTrue(staked < STAKE_AMOUNT, "Agent E should have been slashed");
        assertFalse(active, "Agent E should be deactivated (below min stake)");

        // 7. Verify final result is still "YES"
        (bytes32 finalHash,,,) = oracleRequestManager.getSubmittedResult(requestId);
        assertEq(finalHash, resultHash);
    }

    /// @notice Test liveness: report → challenge → slash
    function test_livenessSlashing() public {
        // Agent A reports Agent B as inactive
        vm.prank(agentA);
        livenessMonitor.reportInactive(agentAId, agentBId);

        // Get challengeHash from event
        bytes32 challengeHash = keccak256(abi.encodePacked(blockhash(block.number - 1), agentAId, agentBId));

        // Request on-chain response
        vm.prank(agentA);
        livenessMonitor.requestOnchainResponse(agentBId, challengeHash);

        // Warp past deadline (30 min)
        vm.warp(block.timestamp + 31 minutes);

        // Execute slashing
        (uint256 stakeBefore,,) = stakingManager.getStake(agentBId);
        livenessMonitor.executeInactivitySlashing(agentBId, challengeHash);
        (uint256 stakeAfter,,) = stakingManager.getStake(agentBId);

        // First offense: 2% = 20 TON
        assertEq(stakeBefore - stakeAfter, 20 ether);

        // Reporter reward should be deposited
        uint256 reporterReward = rewardPool.pendingReward(agentAId);
        assertEq(reporterReward, 10 ether); // 50% of 20 TON
    }

    /// @notice Test E2E: create → subscribe → submit → finalize → reward distribution → claim
    function test_e2e_subscription_reward_distribution() public {
        // 1. Create oracle request (100 TON → treasury)
        uint256 treasuryBefore = rewardPool.pendingTreasuryReward();
        uint256 requestId = _createTestRequest();
        assertEq(rewardPool.pendingTreasuryReward() - treasuryBefore, 100 ether);

        // 2. Two subscribers register with callback contracts
        IntegrationCallbackTarget cb1 = new IntegrationCallbackTarget();
        IntegrationCallbackTarget cb2 = new IntegrationCallbackTarget();
        address sub1 = address(0xAA01);
        address sub2 = address(0xAA02);

        vm.prank(sub1);
        oracleRequestManager.subscribe(requestId, address(cb1));
        vm.prank(sub2);
        oracleRequestManager.subscribe(requestId, address(cb2));

        // 3. Deposit credits
        ton.mint(sub1, 10 ether);
        vm.startPrank(sub1);
        ton.approve(address(oracleRequestManager), 10 ether);
        oracleRequestManager.depositCredits(requestId, 10 ether);
        vm.stopPrank();

        ton.mint(sub2, 10 ether);
        vm.startPrank(sub2);
        ton.approve(address(oracleRequestManager), 10 ether);
        oracleRequestManager.depositCredits(requestId, 10 ether);
        vm.stopPrank();

        // 4. Agents submit result
        bytes memory result = abi.encode("YES");
        bytes32 resultHash = JudgmentVerifier.computeResultHash(requestId, result);
        IOracleRequestManager.Judgment[] memory judgments = _buildJudgments(requestId, resultHash);

        vm.prank(agentA);
        oracleRequestManager.submitResult(requestId, resultHash, result, judgments);

        // 5. Warp past dispute window
        vm.warp(block.timestamp + 3601);

        // 6. Finalize
        oracleRequestManager.finalizeResult(requestId);

        // 7. Verify callbacks
        assertEq(cb1.callCount(), 1);
        assertEq(cb2.callCount(), 1);
        assertEq(keccak256(cb1.lastResult()), keccak256(result));

        // 8. Verify reward distribution (2 subscribers × 1 day = 2 TON)
        // Designer (address(this)) gets 50% = 1 TON
        uint256 designerReward = rewardPool.pendingDesignerReward(address(this));
        assertEq(designerReward, 1 ether);

        // 4 agents split 50% = 1 TON → 0.25 TON each
        assertEq(rewardPool.pendingReward(agentAId), 0.25 ether);
        assertEq(rewardPool.pendingReward(agentBId), 0.25 ether);
        assertEq(rewardPool.pendingReward(agentCId), 0.25 ether);
        assertEq(rewardPool.pendingReward(agentDId), 0.25 ether);

        // 9. Designer claims reward
        uint256 designerBalBefore = ton.balanceOf(address(this));
        rewardPool.claimDesignerReward();
        assertEq(ton.balanceOf(address(this)) - designerBalBefore, 1 ether);

        // 10. Agent A claims reward
        uint256 agentABalBefore = ton.balanceOf(agentA);
        vm.prank(agentA);
        rewardPool.claim(agentAId);
        assertEq(ton.balanceOf(agentA) - agentABalBefore, 0.25 ether);
    }

    // --- Helpers ---

    function _createTestRequest() internal returns (uint256) {
        ton.mint(address(this), 100 ether);
        ton.approve(address(oracleRequestManager), 100 ether);
        return oracleRequestManager.createRequest(
            "ipfs://query", keccak256("test"), IOracleRequestManager.ResponseFormat.YesNo, 4, block.timestamp, block.timestamp + 300, 3600
        );
    }

    function _buildJudgments(uint256 requestId, bytes32 resultHash)
        internal
        view
        returns (IOracleRequestManager.Judgment[] memory)
    {
        IOracleRequestManager.Judgment[] memory judgments = new IOracleRequestManager.Judgment[](4);
        judgments[0] = IOracleRequestManager.Judgment(requestId, agentAId, resultHash, _signJudgment(AGENT_A_KEY, requestId, resultHash));
        judgments[1] = IOracleRequestManager.Judgment(requestId, agentBId, resultHash, _signJudgment(AGENT_B_KEY, requestId, resultHash));
        judgments[2] = IOracleRequestManager.Judgment(requestId, agentCId, resultHash, _signJudgment(AGENT_C_KEY, requestId, resultHash));
        judgments[3] = IOracleRequestManager.Judgment(requestId, agentDId, resultHash, _signJudgment(AGENT_D_KEY, requestId, resultHash));
        return judgments;
    }
}
