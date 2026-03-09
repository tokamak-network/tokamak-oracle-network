// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "./helpers/TestSetup.sol";

/// @title BugFixesTest — Verify all bug fixes discovered during smart contract audit
contract BugFixesTest is TestSetup {
    function setUp() public override {
        super.setUp();
        _setupFiveAgents();
    }

    // =========================================================================
    // Bug #1: submitDissent must validate challenger result format
    // =========================================================================

    function test_revert_dissentInvalidFormat_YesNo() public {
        uint256 requestId = _createYesNoRequest();
        _submitResult(requestId, "YES");

        bytes memory challengerResult = abi.encode("MAYBE");
        bytes32 challengerResultHash = JudgmentVerifier.computeResultHash(requestId, challengerResult);
        bytes memory dissentSig = _signDissent(AGENT_E_KEY, requestId, challengerResultHash);

        vm.prank(agentE);
        vm.expectRevert("challenger result must be YES or NO");
        disputeResolution.submitDissent(requestId, challengerResultHash, challengerResult, dissentSig);
    }

    function test_revert_dissentInvalidFormat_UpDown() public {
        uint256 requestId = _createUpDownRequest();
        _submitResult(requestId, "UP");

        bytes memory challengerResult = abi.encode("LEFT");
        bytes32 challengerResultHash = JudgmentVerifier.computeResultHash(requestId, challengerResult);
        bytes memory dissentSig = _signDissent(AGENT_E_KEY, requestId, challengerResultHash);

        vm.prank(agentE);
        vm.expectRevert("challenger result must be UP or DOWN");
        disputeResolution.submitDissent(requestId, challengerResultHash, challengerResult, dissentSig);
    }

    // =========================================================================
    // Bug #1 (cont): Same result dissent should be rejected
    // =========================================================================

    function test_revert_dissentSameResult() public {
        uint256 requestId = _createYesNoRequest();
        _submitResult(requestId, "YES");

        bytes memory challengerResult = abi.encode("YES");
        bytes32 challengerResultHash = JudgmentVerifier.computeResultHash(requestId, challengerResult);
        bytes memory dissentSig = _signDissent(AGENT_E_KEY, requestId, challengerResultHash);

        vm.prank(agentE);
        vm.expectRevert("challenger result same as original");
        disputeResolution.submitDissent(requestId, challengerResultHash, challengerResult, dissentSig);
    }

    // =========================================================================
    // Bug #3: Expired requests can be marked as Failed
    // =========================================================================

    function test_revert_expireBeforeDeadline() public {
        uint256 requestId = _createYesNoRequest();
        vm.expectRevert("deadline not passed");
        oracleRequestManager.expireRequest(requestId);
    }

    function test_expireRequestAfterDeadline() public {
        uint256 requestId = _createYesNoRequest();
        vm.warp(block.timestamp + 301);
        oracleRequestManager.expireRequest(requestId);
        IOracleRequestManager.OracleRequest memory req = oracleRequestManager.getRequest(requestId);
        assertTrue(req.status == IOracleRequestManager.RequestStatus.Failed);
        assertEq(oracleRequestManager.totalFailed(), 1);
    }

    // =========================================================================
    // Bug #5: createRequest requires TON allowance
    // =========================================================================

    function test_revert_createRequestNoAllowance() public {
        ton.mint(address(this), 1000 ether);
        // NO approve
        vm.expectRevert(); 
        oracleRequestManager.createRequest(
            "ipfs://query", keccak256("test"),
            IOracleRequestManager.ResponseFormat.YesNo,
            4, block.timestamp, block.timestamp + 300, 3600, 0
        );
    }

    // =========================================================================
    // Bug #6: quorumRequired cannot exceed active agent count
    // =========================================================================

    function test_revert_quorumExceedsActiveAgents() public {
        ton.mint(address(this), 1000 ether);
        ton.approve(address(oracleRequestManager), 1000 ether);
        vm.expectRevert("quorum exceeds active agents");
        oracleRequestManager.createRequest(
            "ipfs://query", keccak256("test"),
            IOracleRequestManager.ResponseFormat.YesNo,
            100, // only 5 agents active
            block.timestamp, block.timestamp + 300, 3600, 0
        );
    }

    // =========================================================================
    // Helpers
    // =========================================================================

    function _createYesNoRequest() internal returns (uint256) {
        ton.mint(address(this), 1000 ether);
        ton.approve(address(oracleRequestManager), 1000 ether);
        return oracleRequestManager.createRequest(
            "ipfs://query", keccak256("test"),
            IOracleRequestManager.ResponseFormat.YesNo,
            4, block.timestamp, block.timestamp + 300, 3600, 0
        );
    }

    function _createUpDownRequest() internal returns (uint256) {
        ton.mint(address(this), 1000 ether);
        ton.approve(address(oracleRequestManager), 1000 ether);
        return oracleRequestManager.createRequest(
            "ipfs://query", keccak256("test"),
            IOracleRequestManager.ResponseFormat.UpDown,
            4, block.timestamp, block.timestamp + 300, 3600, 0
        );
    }

    function _submitResult(uint256 requestId, string memory answer) internal {
        bytes memory result = abi.encode(answer);
        bytes32 resultHash = JudgmentVerifier.computeResultHash(requestId, result);

        IOracleRequestManager.Judgment[] memory judgments = new IOracleRequestManager.Judgment[](4);
        judgments[0] = IOracleRequestManager.Judgment(requestId, agentAId, resultHash, _signJudgment(AGENT_A_KEY, requestId, resultHash));
        judgments[1] = IOracleRequestManager.Judgment(requestId, agentBId, resultHash, _signJudgment(AGENT_B_KEY, requestId, resultHash));
        judgments[2] = IOracleRequestManager.Judgment(requestId, agentCId, resultHash, _signJudgment(AGENT_C_KEY, requestId, resultHash));
        judgments[3] = IOracleRequestManager.Judgment(requestId, agentDId, resultHash, _signJudgment(AGENT_D_KEY, requestId, resultHash));

        vm.prank(agentA);
        oracleRequestManager.submitResult(requestId, resultHash, result, judgments);
    }
}
