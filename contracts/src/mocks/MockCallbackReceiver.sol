// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "../interfaces/ITokamakOracleCallback.sol";

/// @title MockCallbackReceiver — Test contract for receiving oracle callbacks
/// @notice Deployed alongside other contracts in local test environments.
///         Records every callback for easy verification via events and storage.
contract MockCallbackReceiver is ITokamakOracleCallback {
    struct CallbackRecord {
        uint256 requestId;
        bytes result;
        uint256 timestamp;
    }

    /// @notice Emitted on every successful callback
    event OracleCallbackReceived(uint256 indexed requestId, bytes result);

    /// @notice All callback records in order
    CallbackRecord[] public callbacks;

    /// @notice Quick lookup: requestId → result bytes
    mapping(uint256 => bytes) public results;

    /// @notice Total number of callbacks received
    uint256 public callbackCount;

    /// @inheritdoc ITokamakOracleCallback
    function tokamakOracleCallback(uint256 requestId, bytes calldata result) external override {
        callbacks.push(CallbackRecord({
            requestId: requestId,
            result: result,
            timestamp: block.timestamp
        }));
        results[requestId] = result;
        callbackCount++;

        emit OracleCallbackReceived(requestId, result);
    }

    /// @notice Get the latest callback record
    function getLatestCallback() external view returns (uint256 requestId, bytes memory result, uint256 timestamp) {
        require(callbacks.length > 0, "No callbacks received");
        CallbackRecord memory r = callbacks[callbacks.length - 1];
        return (r.requestId, r.result, r.timestamp);
    }

    /// @notice Get result for a specific requestId
    function getResult(uint256 requestId) external view returns (bytes memory) {
        return results[requestId];
    }
}
