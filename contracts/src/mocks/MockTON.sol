// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Permit.sol";

/// @title MockTON — Test ERC-20 token representing TOKAMAK (TON)
/// @dev Supports ERC-2612 permit for gasless approvals
contract MockTON is ERC20, ERC20Permit {
    constructor() ERC20("Tokamak Network Token", "TON") ERC20Permit("Tokamak Network Token") {}

    /// @notice Anyone can mint tokens for testing
    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }
}
