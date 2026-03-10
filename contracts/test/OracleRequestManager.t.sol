// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "./helpers/TestSetup.sol";
import "../src/interfaces/ITokamakOracleCallback.sol";

/// @dev Mock callback target that records calls for testing
contract MockCallbackTarget is ITokamakOracleCallback {
    uint256 public lastRequestId;
    bytes public lastResult;
    uint256 public callCount;

    function tokamakOracleCallback(uint256 requestId, bytes calldata result) external override {
        lastRequestId = requestId;
        lastResult = result;
        callCount++;
    }
}

/// @dev Mock callback target that always reverts
contract RevertingCallbackTarget is ITokamakOracleCallback {
    function tokamakOracleCallback(uint256, bytes calldata) external pure override {
        revert("callback intentionally reverted");
    }
}

/// @dev Mock callback target that consumes all gas
contract GasGuzzlerCallbackTarget is ITokamakOracleCallback {
    function tokamakOracleCallback(uint256, bytes calldata) external override {
        // Infinite loop to exhaust gas
        while (true) {}
    }
}

contract OracleRequestManagerTest is TestSetup {
    uint256 internal constant REGISTRATION_FEE = 100 ether;
    uint256 internal constant DAILY_FEE = 1 ether;

    function setUp() public override {
        super.setUp();
        _setupFiveAgents();
    }

    // ─── createRequest tests ───

    function test_createRequest() public {
        uint256 requestId = _createTestRequest();
        IOracleRequestManager.OracleRequest memory req = oracleRequestManager.getRequest(requestId);

        assertEq(req.requestId, 0);
        assertEq(req.requester, address(this));
        assertEq(req.quorumRequired, 4);
        assertTrue(req.responseFormat == IOracleRequestManager.ResponseFormat.YesNo);
        assertTrue(req.status == IOracleRequestManager.RequestStatus.Pending);
        assertEq(oracleRequestManager.requestCount(), 1);
        assertEq(oracleRequestManager.totalRequests(), 1);
    }

    function test_createRequest_100ton_to_treasury() public {
        uint256 treasuryBefore = rewardPool.pendingTreasuryReward();
        _createTestRequest();
        uint256 treasuryAfter = rewardPool.pendingTreasuryReward();

        assertEq(treasuryAfter - treasuryBefore, REGISTRATION_FEE);
        // OracleRequestManager should have 0 balance (forwarded to RewardPool)
        assertEq(ton.balanceOf(address(oracleRequestManager)), 0);
    }

    // ─── submitResult tests ───

    function test_submitResult_YesNo() public {
        uint256 requestId = _createTestRequest();
        bytes memory result = abi.encode("YES");
        bytes32 resultHash = JudgmentVerifier.computeResultHash(requestId, result);

        IOracleRequestManager.Judgment[] memory judgments = _buildJudgments(requestId, resultHash);

        vm.prank(agentA);
        oracleRequestManager.submitResult(requestId, resultHash, result, judgments);

        IOracleRequestManager.OracleRequest memory req = oracleRequestManager.getRequest(requestId);
        assertTrue(req.status == IOracleRequestManager.RequestStatus.Submitted);
    }

    function test_submitResult_UpDown() public {
        uint256 requestId = _createTestRequestUpDown();
        bytes memory result = abi.encode("DOWN");
        bytes32 resultHash = JudgmentVerifier.computeResultHash(requestId, result);

        IOracleRequestManager.Judgment[] memory judgments = _buildJudgments(requestId, resultHash);

        vm.prank(agentA);
        oracleRequestManager.submitResult(requestId, resultHash, result, judgments);

        IOracleRequestManager.OracleRequest memory req = oracleRequestManager.getRequest(requestId);
        assertTrue(req.status == IOracleRequestManager.RequestStatus.Submitted);
    }

    function test_revert_invalidResponseFormat_YesNo() public {
        uint256 requestId = _createTestRequest();
        bytes memory result = abi.encode("MAYBE");
        bytes32 resultHash = JudgmentVerifier.computeResultHash(requestId, result);

        IOracleRequestManager.Judgment[] memory judgments = _buildJudgments(requestId, resultHash);

        vm.prank(agentA);
        vm.expectRevert("result must be YES or NO");
        oracleRequestManager.submitResult(requestId, resultHash, result, judgments);
    }

    function test_revert_invalidResponseFormat_UpDown() public {
        uint256 requestId = _createTestRequestUpDown();
        bytes memory result = abi.encode("LEFT");
        bytes32 resultHash = JudgmentVerifier.computeResultHash(requestId, result);

        IOracleRequestManager.Judgment[] memory judgments = _buildJudgments(requestId, resultHash);

        vm.prank(agentA);
        vm.expectRevert("result must be UP or DOWN");
        oracleRequestManager.submitResult(requestId, resultHash, result, judgments);
    }

    function test_submitInsufficientQuorum() public {
        uint256 requestId = _createTestRequest();
        bytes memory result = abi.encode("YES");
        bytes32 resultHash = JudgmentVerifier.computeResultHash(requestId, result);

        IOracleRequestManager.Judgment[] memory judgments = new IOracleRequestManager.Judgment[](3);
        judgments[0] = IOracleRequestManager.Judgment(
            requestId, agentAId, resultHash, _signJudgment(AGENT_A_KEY, requestId, resultHash)
        );
        judgments[1] = IOracleRequestManager.Judgment(
            requestId, agentBId, resultHash, _signJudgment(AGENT_B_KEY, requestId, resultHash)
        );
        judgments[2] = IOracleRequestManager.Judgment(
            requestId, agentCId, resultHash, _signJudgment(AGENT_C_KEY, requestId, resultHash)
        );

        vm.prank(agentA);
        vm.expectRevert("insufficient quorum");
        oracleRequestManager.submitResult(requestId, resultHash, result, judgments);
    }

    function test_submitTooEarly() public {
        uint256 startTime = block.timestamp + 100;
        ton.mint(address(this), REGISTRATION_FEE);
        ton.approve(address(oracleRequestManager), REGISTRATION_FEE);
        uint256 requestId = oracleRequestManager.createRequest(
            "ipfs://query",
            keccak256("test query"),
            IOracleRequestManager.ResponseFormat.YesNo,
            4,
            startTime,
            startTime + 300,
            3600
        );

        bytes memory result = abi.encode("YES");
        bytes32 resultHash = JudgmentVerifier.computeResultHash(requestId, result);

        IOracleRequestManager.Judgment[] memory judgments = _buildJudgments(requestId, resultHash);

        vm.prank(agentA);
        vm.expectRevert("too early");
        oracleRequestManager.submitResult(requestId, resultHash, result, judgments);

        vm.warp(startTime);
        vm.prank(agentA);
        oracleRequestManager.submitResult(requestId, resultHash, result, judgments);
    }

    // ─── finalize tests ───

    function test_finalizeAfterDisputeWindow() public {
        uint256 requestId = _createTestRequest();
        _submitTestResult(requestId);

        vm.expectRevert("dispute window active");
        oracleRequestManager.finalizeResult(requestId);

        vm.warp(block.timestamp + 3601);
        oracleRequestManager.finalizeResult(requestId);

        IOracleRequestManager.OracleRequest memory req = oracleRequestManager.getRequest(requestId);
        assertTrue(req.status == IOracleRequestManager.RequestStatus.Finalized);
        assertEq(oracleRequestManager.totalFinalized(), 1);
    }

    function test_finalize_no_subscribers_no_revert() public {
        uint256 requestId = _createTestRequest();
        _submitTestResult(requestId);
        vm.warp(block.timestamp + 3601);

        // Should finalize without revert even without subscribers
        oracleRequestManager.finalizeResult(requestId);

        IOracleRequestManager.OracleRequest memory req = oracleRequestManager.getRequest(requestId);
        assertTrue(req.status == IOracleRequestManager.RequestStatus.Finalized);
    }

    // ─── Subscription & Credit tests ───

    function test_subscribe_with_callback_address() public {
        uint256 requestId = _createTestRequest();
        MockCallbackTarget target = new MockCallbackTarget();

        address subscriber = address(0x9999);
        vm.prank(subscriber);
        oracleRequestManager.subscribe(requestId, address(target));

        (address cb, uint256 credits, uint256 lastCharged, bool active) =
            oracleRequestManager.getSubscriberInfo(requestId, subscriber);
        assertEq(cb, address(target));
        assertEq(credits, 0);
        assertTrue(active);
        assertEq(lastCharged, block.timestamp);
        assertEq(oracleRequestManager.getSubscribers(requestId).length, 1);
    }

    function test_subscribe_rejects_eoa_callback() public {
        uint256 requestId = _createTestRequest();
        address eoaCallback = address(0x1234);

        vm.expectRevert("callback must be a contract");
        oracleRequestManager.subscribe(requestId, eoaCallback);
    }

    function test_subscribe_rejects_duplicate() public {
        uint256 requestId = _createTestRequest();
        MockCallbackTarget target = new MockCallbackTarget();

        oracleRequestManager.subscribe(requestId, address(target));

        vm.expectRevert("already subscribed");
        oracleRequestManager.subscribe(requestId, address(target));
    }

    function test_depositCredits() public {
        uint256 requestId = _createTestRequest();
        MockCallbackTarget target = new MockCallbackTarget();
        address subscriber = address(this);

        oracleRequestManager.subscribe(requestId, address(target));

        ton.mint(subscriber, 10 ether);
        ton.approve(address(oracleRequestManager), 10 ether);
        oracleRequestManager.depositCredits(requestId, 10 ether);

        (, uint256 credits,,) = oracleRequestManager.getSubscriberInfo(requestId, subscriber);
        assertEq(credits, 10 ether);
    }

    function test_withdrawCredits() public {
        uint256 requestId = _createTestRequest();
        MockCallbackTarget target = new MockCallbackTarget();

        oracleRequestManager.subscribe(requestId, address(target));

        ton.mint(address(this), 10 ether);
        ton.approve(address(oracleRequestManager), 10 ether);
        oracleRequestManager.depositCredits(requestId, 10 ether);

        uint256 balBefore = ton.balanceOf(address(this));
        oracleRequestManager.withdrawCredits(requestId, 5 ether);
        uint256 balAfter = ton.balanceOf(address(this));

        assertEq(balAfter - balBefore, 5 ether);
        (, uint256 credits,,) = oracleRequestManager.getSubscriberInfo(requestId, address(this));
        assertEq(credits, 5 ether);
    }

    function test_withdrawCredits_rejects_over_balance() public {
        uint256 requestId = _createTestRequest();
        MockCallbackTarget target = new MockCallbackTarget();

        oracleRequestManager.subscribe(requestId, address(target));

        ton.mint(address(this), 5 ether);
        ton.approve(address(oracleRequestManager), 5 ether);
        oracleRequestManager.depositCredits(requestId, 5 ether);

        vm.expectRevert("insufficient credits");
        oracleRequestManager.withdrawCredits(requestId, 10 ether);
    }

    function test_unsubscribe() public {
        uint256 requestId = _createTestRequest();
        MockCallbackTarget target = new MockCallbackTarget();

        oracleRequestManager.subscribe(requestId, address(target));
        assertEq(oracleRequestManager.getSubscribers(requestId).length, 1);

        oracleRequestManager.unsubscribe(requestId);
        assertEq(oracleRequestManager.getSubscribers(requestId).length, 0);
    }

    // ─── Finalize with subscription fee charging ───

    function test_finalize_charges_daily_fee() public {
        uint256 requestId = _createTestRequest();
        MockCallbackTarget target = new MockCallbackTarget();

        oracleRequestManager.subscribe(requestId, address(target));
        ton.mint(address(this), 10 ether);
        ton.approve(address(oracleRequestManager), 10 ether);
        oracleRequestManager.depositCredits(requestId, 10 ether);

        _submitTestResult(requestId);

        // Warp 3 days + dispute window
        vm.warp(block.timestamp + 3 days + 3601);
        oracleRequestManager.finalizeResult(requestId);

        // Should have charged ~3 days (3 TON) — the actual daysPassed depends on exact timing
        (, uint256 credits,,) = oracleRequestManager.getSubscriberInfo(requestId, address(this));
        // lastChargedAt was set at subscribe time, dispute window is 1 hour
        // days = (3 days + 3601s) / 86400 = 3 days + 1hr ~= 3 days
        assertTrue(credits < 10 ether); // Some credits charged
        assertEq(target.callCount(), 1); // Callback executed
    }

    function test_finalize_distributes_50_50() public {
        uint256 requestId = _createTestRequest();
        MockCallbackTarget target = new MockCallbackTarget();
        address subscriber = address(0xAAAA);

        vm.prank(subscriber);
        oracleRequestManager.subscribe(requestId, address(target));

        ton.mint(subscriber, 10 ether);
        vm.startPrank(subscriber);
        ton.approve(address(oracleRequestManager), 10 ether);
        oracleRequestManager.depositCredits(requestId, 10 ether);
        vm.stopPrank();

        _submitTestResult(requestId);

        // Warp just past dispute window (< 1 day from subscribe = 1 day minimum charge)
        vm.warp(block.timestamp + 3601);
        oracleRequestManager.finalizeResult(requestId);

        // 1 day minimum → 1 TON collected
        // Designer (address(this)) gets 50% = 0.5 TON
        // Agents (4 participants) get 50% = 0.5 TON / 4 = 0.125 TON each
        address designer = address(this);
        uint256 designerReward = rewardPool.pendingDesignerReward(designer);
        assertEq(designerReward, 0.5 ether);

        uint256 agentAReward = rewardPool.pendingReward(agentAId);
        uint256 agentBReward = rewardPool.pendingReward(agentBId);
        uint256 agentCReward = rewardPool.pendingReward(agentCId);
        uint256 agentDReward = rewardPool.pendingReward(agentDId);
        assertEq(agentAReward, 0.125 ether);
        assertEq(agentBReward, 0.125 ether);
        assertEq(agentCReward, 0.125 ether);
        assertEq(agentDReward, 0.125 ether);
    }

    function test_finalize_deactivates_insufficient_credits() public {
        uint256 requestId = _createTestRequest();
        MockCallbackTarget target = new MockCallbackTarget();

        oracleRequestManager.subscribe(requestId, address(target));

        // Deposit only 0.5 TON (less than 1 day minimum)
        ton.mint(address(this), 0.5 ether);
        ton.approve(address(oracleRequestManager), 0.5 ether);
        oracleRequestManager.depositCredits(requestId, 0.5 ether);

        _submitTestResult(requestId);
        vm.warp(block.timestamp + 3601);
        oracleRequestManager.finalizeResult(requestId);

        // Should be deactivated
        (,, , bool active) = oracleRequestManager.getSubscriberInfo(requestId, address(this));
        assertFalse(active);
        // Callback should NOT have been executed
        assertEq(target.callCount(), 0);
    }

    function test_callback_only_for_active_subscribers() public {
        uint256 requestId = _createTestRequest();
        MockCallbackTarget goodTarget = new MockCallbackTarget();
        MockCallbackTarget poorTarget = new MockCallbackTarget();

        address richSubscriber = address(0xBBBB);
        address poorSubscriber = address(0xCCCC);

        // Rich subscriber: enough credits
        vm.prank(richSubscriber);
        oracleRequestManager.subscribe(requestId, address(goodTarget));
        ton.mint(richSubscriber, 10 ether);
        vm.startPrank(richSubscriber);
        ton.approve(address(oracleRequestManager), 10 ether);
        oracleRequestManager.depositCredits(requestId, 10 ether);
        vm.stopPrank();

        // Poor subscriber: insufficient credits
        vm.prank(poorSubscriber);
        oracleRequestManager.subscribe(requestId, address(poorTarget));
        ton.mint(poorSubscriber, 0.1 ether);
        vm.startPrank(poorSubscriber);
        ton.approve(address(oracleRequestManager), 0.1 ether);
        oracleRequestManager.depositCredits(requestId, 0.1 ether);
        vm.stopPrank();

        _submitTestResult(requestId);
        vm.warp(block.timestamp + 3601);
        oracleRequestManager.finalizeResult(requestId);

        assertEq(goodTarget.callCount(), 1); // Active → callback
        assertEq(poorTarget.callCount(), 0); // Deactivated → no callback
    }

    function test_designer_claim_reward() public {
        uint256 requestId = _createTestRequest();
        MockCallbackTarget target = new MockCallbackTarget();
        address subscriber = address(0xDDDD);

        vm.prank(subscriber);
        oracleRequestManager.subscribe(requestId, address(target));
        ton.mint(subscriber, 10 ether);
        vm.startPrank(subscriber);
        ton.approve(address(oracleRequestManager), 10 ether);
        oracleRequestManager.depositCredits(requestId, 10 ether);
        vm.stopPrank();

        _submitTestResult(requestId);
        vm.warp(block.timestamp + 3601);
        oracleRequestManager.finalizeResult(requestId);

        // Designer claims
        address designer = address(this);
        uint256 reward = rewardPool.pendingDesignerReward(designer);
        assertTrue(reward > 0);

        uint256 balBefore = ton.balanceOf(designer);
        rewardPool.claimDesignerReward();
        uint256 balAfter = ton.balanceOf(designer);

        assertEq(balAfter - balBefore, reward);
        assertEq(rewardPool.pendingDesignerReward(designer), 0);
    }

    function test_agent_claim_reward() public {
        uint256 requestId = _createTestRequest();
        MockCallbackTarget target = new MockCallbackTarget();
        address subscriber = address(0xEEEE);

        vm.prank(subscriber);
        oracleRequestManager.subscribe(requestId, address(target));
        ton.mint(subscriber, 10 ether);
        vm.startPrank(subscriber);
        ton.approve(address(oracleRequestManager), 10 ether);
        oracleRequestManager.depositCredits(requestId, 10 ether);
        vm.stopPrank();

        _submitTestResult(requestId);
        vm.warp(block.timestamp + 3601);
        oracleRequestManager.finalizeResult(requestId);

        // Agent A claims
        uint256 reward = rewardPool.pendingReward(agentAId);
        assertTrue(reward > 0);

        uint256 balBefore = ton.balanceOf(agentA);
        vm.prank(agentA);
        rewardPool.claim(agentAId);
        uint256 balAfter = ton.balanceOf(agentA);

        assertEq(balAfter - balBefore, reward);
    }

    function test_multiple_subscribers_mixed_status() public {
        uint256 requestId = _createTestRequest();

        MockCallbackTarget target1 = new MockCallbackTarget();
        MockCallbackTarget target2 = new MockCallbackTarget();
        MockCallbackTarget target3 = new MockCallbackTarget();

        address sub1 = address(0x1111);
        address sub2 = address(0x2222);
        address sub3 = address(0x3333);

        // sub1: 10 TON (enough)
        vm.prank(sub1);
        oracleRequestManager.subscribe(requestId, address(target1));
        ton.mint(sub1, 10 ether);
        vm.startPrank(sub1);
        ton.approve(address(oracleRequestManager), 10 ether);
        oracleRequestManager.depositCredits(requestId, 10 ether);
        vm.stopPrank();

        // sub2: 0.1 TON (not enough)
        vm.prank(sub2);
        oracleRequestManager.subscribe(requestId, address(target2));
        ton.mint(sub2, 0.1 ether);
        vm.startPrank(sub2);
        ton.approve(address(oracleRequestManager), 0.1 ether);
        oracleRequestManager.depositCredits(requestId, 0.1 ether);
        vm.stopPrank();

        // sub3: 5 TON (enough)
        vm.prank(sub3);
        oracleRequestManager.subscribe(requestId, address(target3));
        ton.mint(sub3, 5 ether);
        vm.startPrank(sub3);
        ton.approve(address(oracleRequestManager), 5 ether);
        oracleRequestManager.depositCredits(requestId, 5 ether);
        vm.stopPrank();

        _submitTestResult(requestId);
        vm.warp(block.timestamp + 3601);
        oracleRequestManager.finalizeResult(requestId);

        // sub1 & sub3: active, callback called
        assertEq(target1.callCount(), 1);
        assertEq(target3.callCount(), 1);
        // sub2: deactivated, no callback
        assertEq(target2.callCount(), 0);

        // Rewards: 2 TON collected (2 active subscribers × 1 day)
        address designer = address(this);
        uint256 designerReward = rewardPool.pendingDesignerReward(designer);
        assertEq(designerReward, 1 ether); // 50% of 2 TON
    }

    // ─── Callback edge cases ───

    function test_revertingCallbackIsolation() public {
        uint256 requestId = _createTestRequest();
        MockCallbackTarget goodTarget = new MockCallbackTarget();
        RevertingCallbackTarget badTarget = new RevertingCallbackTarget();

        address sub1 = address(0xAAA1);
        address sub2 = address(0xAAA2);

        vm.prank(sub1);
        oracleRequestManager.subscribe(requestId, address(badTarget));
        ton.mint(sub1, 10 ether);
        vm.startPrank(sub1);
        ton.approve(address(oracleRequestManager), 10 ether);
        oracleRequestManager.depositCredits(requestId, 10 ether);
        vm.stopPrank();

        vm.prank(sub2);
        oracleRequestManager.subscribe(requestId, address(goodTarget));
        ton.mint(sub2, 10 ether);
        vm.startPrank(sub2);
        ton.approve(address(oracleRequestManager), 10 ether);
        oracleRequestManager.depositCredits(requestId, 10 ether);
        vm.stopPrank();

        _submitTestResult(requestId);
        vm.warp(block.timestamp + 3601);

        // Should NOT revert despite bad callback
        oracleRequestManager.finalizeResult(requestId);

        assertEq(goodTarget.callCount(), 1);
    }

    function test_maxSubscribers() public {
        uint256 requestId = _createTestRequest();
        for (uint256 i = 0; i < 100; i++) {
            MockCallbackTarget t = new MockCallbackTarget();
            address sub = address(uint160(0xF0000 + i));
            vm.prank(sub);
            oracleRequestManager.subscribe(requestId, address(t));
        }

        MockCallbackTarget extra = new MockCallbackTarget();
        address extraSub = address(0xFFFFF);
        vm.prank(extraSub);
        vm.expectRevert("max subscribers reached");
        oracleRequestManager.subscribe(requestId, address(extra));
    }

    // ─── expireRequest tests ───

    function test_expireRequest_metrics() public {
        uint256 requestId = _createTestRequest();
        vm.warp(block.timestamp + 1000);
        oracleRequestManager.expireRequest(requestId);

        assertEq(oracleRequestManager.totalFailed(), 1);
    }

    // ─── Helpers ───

    function _createTestRequest() internal returns (uint256) {
        ton.mint(address(this), REGISTRATION_FEE);
        ton.approve(address(oracleRequestManager), REGISTRATION_FEE);
        return oracleRequestManager.createRequest(
            "ipfs://query",
            keccak256("test query"),
            IOracleRequestManager.ResponseFormat.YesNo,
            4,
            block.timestamp,
            block.timestamp + 300,
            3600
        );
    }

    function _createTestRequestUpDown() internal returns (uint256) {
        ton.mint(address(this), REGISTRATION_FEE);
        ton.approve(address(oracleRequestManager), REGISTRATION_FEE);
        return oracleRequestManager.createRequest(
            "ipfs://query",
            keccak256("test query"),
            IOracleRequestManager.ResponseFormat.UpDown,
            4,
            block.timestamp,
            block.timestamp + 300,
            3600
        );
    }

    function _buildJudgments(uint256 requestId, bytes32 resultHash)
        internal
        view
        returns (IOracleRequestManager.Judgment[] memory)
    {
        IOracleRequestManager.Judgment[] memory judgments = new IOracleRequestManager.Judgment[](4);
        judgments[0] = IOracleRequestManager.Judgment(
            requestId, agentAId, resultHash, _signJudgment(AGENT_A_KEY, requestId, resultHash)
        );
        judgments[1] = IOracleRequestManager.Judgment(
            requestId, agentBId, resultHash, _signJudgment(AGENT_B_KEY, requestId, resultHash)
        );
        judgments[2] = IOracleRequestManager.Judgment(
            requestId, agentCId, resultHash, _signJudgment(AGENT_C_KEY, requestId, resultHash)
        );
        judgments[3] = IOracleRequestManager.Judgment(
            requestId, agentDId, resultHash, _signJudgment(AGENT_D_KEY, requestId, resultHash)
        );
        return judgments;
    }

    function _submitTestResult(uint256 requestId) internal {
        bytes memory result = abi.encode("YES");
        bytes32 resultHash = JudgmentVerifier.computeResultHash(requestId, result);

        IOracleRequestManager.Judgment[] memory judgments = _buildJudgments(requestId, resultHash);

        vm.prank(agentA);
        oracleRequestManager.submitResult(requestId, resultHash, result, judgments);
    }
}
