// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// @title MockTON — Test ERC-20 token representing TOKAMAK (TON)
contract MockTON is ERC20 {
    constructor() ERC20("Tokamak Network Token", "TON") {}

    /// @notice Anyone can mint tokens for testing
    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }
}
