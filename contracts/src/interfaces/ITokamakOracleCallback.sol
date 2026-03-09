// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title ITokamakOracleCallback — Interface for contracts receiving oracle results
/// @notice Implement this interface to receive automatic notifications when oracle results are finalized
interface ITokamakOracleCallback {
    /// @notice Called when an oracle result is finalized
    /// @param requestId The oracle request ID
    /// @param result The finalized result data (abi-encoded string)
    function tokamakOracleCallback(uint256 requestId, bytes calldata result) external;
}
