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
    function setUp() public override {
        super.setUp();
        _setupFiveAgents();
    }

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
        assertEq(ton.balanceOf(address(oracleRequestManager)), 1000 ether);
    }

    function test_submitResult_YesNo() public {
        uint256 requestId = _createTestRequest(); // YesNo format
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
        uint256 requestId = _createTestRequest(); // YesNo format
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

    function test_submitInsufficientQuorum() public {
        uint256 requestId = _createTestRequest();
        bytes memory result = abi.encode("YES");
        bytes32 resultHash = JudgmentVerifier.computeResultHash(requestId, result);

        IOracleRequestManager.Judgment[] memory judgments = new IOracleRequestManager.Judgment[](3);
        judgments[0] = IOracleRequestManager.Judgment(requestId, agentAId, resultHash, _signJudgment(AGENT_A_KEY, requestId, resultHash));
        judgments[1] = IOracleRequestManager.Judgment(requestId, agentBId, resultHash, _signJudgment(AGENT_B_KEY, requestId, resultHash));
        judgments[2] = IOracleRequestManager.Judgment(requestId, agentCId, resultHash, _signJudgment(AGENT_C_KEY, requestId, resultHash));

        vm.prank(agentA);
        vm.expectRevert("insufficient quorum");
        oracleRequestManager.submitResult(requestId, resultHash, result, judgments);
    }

    function test_submitTooEarly() public {
        uint256 startTime = block.timestamp + 100;
        ton.mint(address(this), 1000 ether);
        ton.approve(address(oracleRequestManager), 1000 ether);
        uint256 requestId = oracleRequestManager.createRequest(
            "ipfs://query",
            keccak256("test query"),
            IOracleRequestManager.ResponseFormat.YesNo,
            4,
            startTime,
            startTime + 300,
            3600,
            0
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

    // --- Subscription & Callback Tests ---

    function test_multiSubscriptionAndCallbacks() public {
        uint256 requestId = _createTestRequest();
        
        MockCallbackTarget target1 = new MockCallbackTarget();
        MockCallbackTarget target2 = new MockCallbackTarget();
        
        oracleRequestManager.subscribe(requestId); // this reverts because address(this) is not a contract
    }

    function test_subscriptionByContracts() public {
        uint256 requestId = _createTestRequest();
        MockCallbackTarget target1 = new MockCallbackTarget();
        MockCallbackTarget target2 = new MockCallbackTarget();

        vm.prank(address(target1));
        oracleRequestManager.subscribe(requestId);
        
        vm.prank(address(target2));
        oracleRequestManager.subscribe(requestId);

        assertEq(oracleRequestManager.getSubscribers(requestId).length, 2);

        _submitTestResult(requestId);
        vm.warp(block.timestamp + 3601);
        oracleRequestManager.finalizeResult(requestId);

        assertEq(target1.callCount(), 1);
        assertEq(target2.callCount(), 1);
    }

    function test_unsubscribe() public {
        uint256 requestId = _createTestRequest();
        MockCallbackTarget target1 = new MockCallbackTarget();

        vm.prank(address(target1));
        oracleRequestManager.subscribe(requestId);
        assertEq(oracleRequestManager.getSubscribers(requestId).length, 1);

        vm.prank(address(target1));
        oracleRequestManager.unsubscribe(requestId);
        assertEq(oracleRequestManager.getSubscribers(requestId).length, 0);
    }

    function test_revertingCallbackIsolation() public {
        uint256 requestId = _createTestRequest();
        MockCallbackTarget goodTarget = new MockCallbackTarget();
        RevertingCallbackTarget badTarget = new RevertingCallbackTarget();

        vm.prank(address(badTarget));
        oracleRequestManager.subscribe(requestId);
        vm.prank(address(goodTarget));
        oracleRequestManager.subscribe(requestId);

        _submitTestResult(requestId);
        vm.warp(block.timestamp + 3601);
        
        // Should NOT revert
        oracleRequestManager.finalizeResult(requestId);

        assertEq(goodTarget.callCount(), 1);
    }

    function test_maxSubscribers() public {
        uint256 requestId = _createTestRequest();
        for (uint256 i = 0; i < 100; i++) {
            MockCallbackTarget t = new MockCallbackTarget();
            vm.prank(address(t));
            oracleRequestManager.subscribe(requestId);
        }

        MockCallbackTarget extra = new MockCallbackTarget();
        vm.prank(address(extra));
        vm.expectRevert("max subscribers reached");
        oracleRequestManager.subscribe(requestId);
    }

    function test_expireRequest_metrics() public {
        uint256 requestId = _createTestRequest();
        vm.warp(block.timestamp + 1000);
        oracleRequestManager.expireRequest(requestId);
        
        assertEq(oracleRequestManager.totalFailed(), 1);
    }

    function test_recurringOracle() public {
        uint256 interval = 3600;
        // Use explicit timestamps to avoid via-ir block.timestamp caching issues
        uint256 t0 = 1000;
        vm.warp(t0);

        ton.mint(address(this), 1000 ether);
        ton.approve(address(oracleRequestManager), 1000 ether);
        uint256 requestId = oracleRequestManager.createRequest(
            "ipfs://recurring",
            keccak256("recurring query"),
            IOracleRequestManager.ResponseFormat.YesNo,
            4,
            t0,
            t0 + 300,
            60,
            interval
        );

        // 1st run: submit at t0, finalize after dispute window
        _submitTestResult(requestId);
        vm.warp(t0 + 61);
        oracleRequestManager.finalizeResult(requestId);

        IOracleRequestManager.OracleRequest memory req = oracleRequestManager.getRequest(requestId);
        assertEq(uint(req.status), uint(IOracleRequestManager.RequestStatus.Pending));
        assertEq(req.startTime, t0 + interval);

        // Verify 1st historical result
        assertEq(oracleRequestManager.getSequenceNumber(requestId), 1);
        (bytes32 h1,,uint256 submitter1,,) = oracleRequestManager.getHistoricalResult(requestId, 0);
        assertTrue(h1 != bytes32(0));
        assertEq(submitter1, agentAId);

        // 2nd run: warp to next cycle start, submit, finalize
        vm.warp(t0 + interval);
        _submitTestResult(requestId);
        vm.warp(t0 + interval + 61);
        oracleRequestManager.finalizeResult(requestId);

        req = oracleRequestManager.getRequest(requestId);
        assertEq(uint(req.status), uint(IOracleRequestManager.RequestStatus.Pending));
        assertEq(req.startTime, t0 + interval * 2);
        assertEq(oracleRequestManager.getSequenceNumber(requestId), 2);

        // Verify 2nd historical result
        (bytes32 h2,,uint256 submitter2,,) = oracleRequestManager.getHistoricalResult(requestId, 1);
        assertTrue(h2 != bytes32(0));
        assertEq(submitter2, agentAId);
    }

    // --- Helpers ---

    function _createTestRequest() internal returns (uint256) {
        ton.mint(address(this), 1000 ether);
        ton.approve(address(oracleRequestManager), 1000 ether);
        return oracleRequestManager.createRequest(
            "ipfs://query",
            keccak256("test query"),
            IOracleRequestManager.ResponseFormat.YesNo,
            4,
            block.timestamp,
            block.timestamp + 300,
            3600,
            0
        );
    }

    function _createTestRequestUpDown() internal returns (uint256) {
        ton.mint(address(this), 1000 ether);
        ton.approve(address(oracleRequestManager), 1000 ether);
        return oracleRequestManager.createRequest(
            "ipfs://query",
            keccak256("test query"),
            IOracleRequestManager.ResponseFormat.UpDown,
            4,
            block.timestamp,
            block.timestamp + 300,
            3600,
            0
        );
    }

    function _buildJudgments(uint256 requestId, bytes32 resultHash) internal view returns (IOracleRequestManager.Judgment[] memory) {
        IOracleRequestManager.Judgment[] memory judgments = new IOracleRequestManager.Judgment[](4);
        judgments[0] = IOracleRequestManager.Judgment(requestId, agentAId, resultHash, _signJudgment(AGENT_A_KEY, requestId, resultHash));
        judgments[1] = IOracleRequestManager.Judgment(requestId, agentBId, resultHash, _signJudgment(AGENT_B_KEY, requestId, resultHash));
        judgments[2] = IOracleRequestManager.Judgment(requestId, agentCId, resultHash, _signJudgment(AGENT_C_KEY, requestId, resultHash));
        judgments[3] = IOracleRequestManager.Judgment(requestId, agentDId, resultHash, _signJudgment(AGENT_D_KEY, requestId, resultHash));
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
