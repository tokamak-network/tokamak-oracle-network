// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "@openzeppelin/contracts/utils/cryptography/MessageHashUtils.sol";

/// @title JudgmentVerifier — Verify agent signatures on judgment results
library JudgmentVerifier {
    using ECDSA for bytes32;
    using MessageHashUtils for bytes32;

    /// @notice Compute the result hash: keccak256(abi.encode(requestId, result))
    function computeResultHash(uint256 requestId, bytes memory result) internal pure returns (bytes32) {
        return keccak256(abi.encode(requestId, result));
    }

    /// @notice Compute the signing message for a judgment
    /// @dev The agent signs: keccak256(abi.encodePacked(requestId, resultHash))
    function computeJudgmentMessage(uint256 requestId, bytes32 resultHash) internal pure returns (bytes32) {
        return keccak256(abi.encodePacked(requestId, resultHash));
    }

    /// @notice Recover the signer address from a judgment signature
    function recoverJudgmentSigner(uint256 requestId, bytes32 resultHash, bytes memory signature)
        internal
        pure
        returns (address)
    {
        bytes32 message = computeJudgmentMessage(requestId, resultHash);
        bytes32 ethSignedMessage = message.toEthSignedMessageHash();
        return ethSignedMessage.recover(signature);
    }

    /// @notice Compute the signing message for a vote
    function computeVoteMessage(uint256 disputeId, bool support) internal pure returns (bytes32) {
        return keccak256(abi.encodePacked(disputeId, support));
    }

    /// @notice Recover the signer address from a vote signature
    function recoverVoteSigner(uint256 disputeId, bool support, bytes memory signature)
        internal
        pure
        returns (address)
    {
        bytes32 message = computeVoteMessage(disputeId, support);
        bytes32 ethSignedMessage = message.toEthSignedMessageHash();
        return ethSignedMessage.recover(signature);
    }

    /// @notice Compute dissent signing message
    function computeDissentMessage(uint256 requestId, bytes32 challengerResultHash)
        internal
        pure
        returns (bytes32)
    {
        return keccak256(abi.encodePacked("dissent", requestId, challengerResultHash));
    }

    /// @notice Recover dissent signer
    function recoverDissentSigner(uint256 requestId, bytes32 challengerResultHash, bytes memory signature)
        internal
        pure
        returns (address)
    {
        bytes32 message = computeDissentMessage(requestId, challengerResultHash);
        bytes32 ethSignedMessage = message.toEthSignedMessageHash();
        return ethSignedMessage.recover(signature);
    }
}
