// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "../interfaces/IRewardPool.sol";
import "../interfaces/IIdentityRegistry.sol";

/// @title RewardPool — Pull-pattern reward pool
/// @dev Accumulates rewards for agents and treasury; beneficiaries claim on their own schedule
contract RewardPool is IRewardPool, Ownable {
    using SafeERC20 for IERC20;

    IERC20 public immutable token;
    IIdentityRegistry public immutable identityRegistry;

    // agentId → pending reward balance
    mapping(uint256 => uint256) private _pendingRewards;

    // designer (address) → pending reward balance
    mapping(address => uint256) private _designerRewards;

    // treasury pending balance
    uint256 private _treasuryBalance;

    // authorized depositors (StakingManager, OracleRequestManager, DisputeResolution, LivenessMonitor)
    mapping(address => bool) public authorizedDepositors;

    modifier onlyAuthorized() {
        require(authorizedDepositors[msg.sender] || msg.sender == owner(), "not authorized");
        _;
    }

    constructor(address _token, address _identityRegistry) Ownable(msg.sender) {
        token = IERC20(_token);
        identityRegistry = IIdentityRegistry(_identityRegistry);
    }

    /// @notice Authorize a depositor contract
    function setAuthorizedDepositor(address depositor, bool authorized) external onlyOwner {
        authorizedDepositors[depositor] = authorized;
    }

    /// @inheritdoc IRewardPool
    function deposit(uint256[] calldata beneficiaries, uint256[] calldata amounts, string calldata reason)
        external
        onlyAuthorized
    {
        require(beneficiaries.length == amounts.length, "length mismatch");

        uint256 totalAmount = 0;
        for (uint256 i = 0; i < beneficiaries.length; i++) {
            _pendingRewards[beneficiaries[i]] += amounts[i];
            totalAmount += amounts[i];
            emit RewardDeposited(beneficiaries[i], amounts[i], reason, _pendingRewards[beneficiaries[i]]);
        }

        if (totalAmount > 0) {
            token.safeTransferFrom(msg.sender, address(this), totalAmount);
        }
    }

    /// @inheritdoc IRewardPool
    function depositToTreasury(uint256 amount, string calldata reason) external onlyAuthorized {
        if (amount > 0) {
            _treasuryBalance += amount;
            token.safeTransferFrom(msg.sender, address(this), amount);
            emit TreasuryDeposited(amount, reason, _treasuryBalance);
        }
    }

    /// @inheritdoc IRewardPool
    function claim(uint256 agentId) external {
        address wallet = identityRegistry.getAgentWallet(agentId);
        require(msg.sender == wallet, "not agent wallet");

        uint256 amount = _pendingRewards[agentId];
        require(amount > 0, "no pending rewards");

        _pendingRewards[agentId] = 0;
        token.safeTransfer(wallet, amount);

        emit RewardClaimed(agentId, wallet, amount, 0);
    }

    /// @inheritdoc IRewardPool
    function claimPartial(uint256 agentId, uint256 amount) external {
        address wallet = identityRegistry.getAgentWallet(agentId);
        require(msg.sender == wallet, "not agent wallet");
        require(_pendingRewards[agentId] >= amount, "insufficient balance");

        _pendingRewards[agentId] -= amount;
        token.safeTransfer(wallet, amount);

        emit RewardClaimed(agentId, wallet, amount, _pendingRewards[agentId]);
    }

    /// @inheritdoc IRewardPool
    function claimTreasury(address to, uint256 amount) external onlyOwner {
        require(_treasuryBalance >= amount, "insufficient treasury");
        _treasuryBalance -= amount;
        token.safeTransfer(to, amount);
        emit TreasuryClaimed(to, amount, _treasuryBalance);
    }

    /// @inheritdoc IRewardPool
    function pendingReward(uint256 agentId) external view returns (uint256) {
        return _pendingRewards[agentId];
    }

    /// @inheritdoc IRewardPool
    function pendingTreasuryReward() external view returns (uint256) {
        return _treasuryBalance;
    }

    /// @inheritdoc IRewardPool
    function depositForDesigner(address designer, uint256 amount, string calldata reason) external onlyAuthorized {
        if (amount > 0) {
            _designerRewards[designer] += amount;
            token.safeTransferFrom(msg.sender, address(this), amount);
            emit DesignerRewardDeposited(designer, amount, reason, _designerRewards[designer]);
        }
    }

    /// @inheritdoc IRewardPool
    function claimDesignerReward() external {
        uint256 amount = _designerRewards[msg.sender];
        require(amount > 0, "no pending designer rewards");
        _designerRewards[msg.sender] = 0;
        token.safeTransfer(msg.sender, amount);
        emit DesignerRewardClaimed(msg.sender, amount, 0);
    }

    /// @inheritdoc IRewardPool
    function pendingDesignerReward(address designer) external view returns (uint256) {
        return _designerRewards[designer];
    }

    /// @inheritdoc IRewardPool
    function totalPoolBalance() external view returns (uint256) {
        return token.balanceOf(address(this));
    }
}
