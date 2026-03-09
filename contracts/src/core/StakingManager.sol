// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "../interfaces/IStakingManager.sol";
import "../interfaces/IIdentityRegistry.sol";

/// @title StakingManager — Agent staking, activation, and slashing
contract StakingManager is IStakingManager, Ownable {
    using SafeERC20 for IERC20;

    IERC20 public immutable token;
    IIdentityRegistry public immutable identityRegistry;

    uint256 public constant MINIMUM_STAKE = 1000 ether; // 1,000 TON
    uint256 public constant UNSTAKE_DELAY = 7 days;

    struct StakeInfo {
        uint256 staked;
        uint256 totalSlashed;
        bool active;
        uint256 unstakeRequestTime;
    }

    // agentId → StakeInfo
    mapping(uint256 => StakeInfo) private _stakes;

    // Active agents tracking
    uint256[] private _activeAgents;
    mapping(uint256 => uint256) private _activeAgentIndex; // agentId → index in _activeAgents + 1 (0 = not present)

    // Authorized slashers (DisputeResolution, LivenessMonitor)
    mapping(address => bool) public authorizedSlashers;

    modifier onlyAuthorizedSlasher() {
        require(authorizedSlashers[msg.sender] || msg.sender == owner(), "not authorized slasher");
        _;
    }

    constructor(address _token, address _identityRegistry) Ownable(msg.sender) {
        token = IERC20(_token);
        identityRegistry = IIdentityRegistry(_identityRegistry);
    }

    /// @notice Authorize a slasher contract
    function setAuthorizedSlasher(address slasher, bool authorized) external onlyOwner {
        authorizedSlashers[slasher] = authorized;
    }

    /// @inheritdoc IStakingManager
    function stake(uint256 agentId, uint256 amount) external {
        require(identityRegistry.agentExists(agentId), "agent not registered");
        address agentWallet = identityRegistry.getAgentWallet(agentId);
        require(msg.sender == agentWallet, "not agent wallet");
        require(amount > 0, "zero amount");

        StakeInfo storage info = _stakes[agentId];
        token.safeTransferFrom(msg.sender, address(this), amount);
        info.staked += amount;

        // Auto-activate if meets minimum
        if (!info.active && info.staked >= MINIMUM_STAKE) {
            info.active = true;
            info.unstakeRequestTime = 0;
            _addActiveAgent(agentId);
            emit AgentActivated(agentId);
        }

        emit Staked(agentId, amount, info.staked);
    }

    /// @inheritdoc IStakingManager
    function requestUnstake(uint256 agentId) external {
        address agentWallet = identityRegistry.getAgentWallet(agentId);
        require(msg.sender == agentWallet, "not agent wallet");

        StakeInfo storage info = _stakes[agentId];
        require(info.staked > 0, "no stake");
        require(info.unstakeRequestTime == 0, "already requested");

        info.unstakeRequestTime = block.timestamp;

        // Deactivate
        if (info.active) {
            info.active = false;
            _removeActiveAgent(agentId);
            emit AgentDeactivated(agentId);
        }

        emit UnstakeRequested(agentId, block.timestamp + UNSTAKE_DELAY);
    }

    /// @inheritdoc IStakingManager
    function unstake(uint256 agentId) external {
        address agentWallet = identityRegistry.getAgentWallet(agentId);
        require(msg.sender == agentWallet, "not agent wallet");

        StakeInfo storage info = _stakes[agentId];
        require(info.unstakeRequestTime > 0, "no unstake request");
        require(block.timestamp >= info.unstakeRequestTime + UNSTAKE_DELAY, "cooldown not over");

        uint256 amount = info.staked;
        info.staked = 0;
        info.unstakeRequestTime = 0;

        token.safeTransfer(agentWallet, amount);

        emit Unstaked(agentId, amount);
    }

    /// @inheritdoc IStakingManager
    function slash(uint256 agentId, uint256 amount, string calldata reason) external onlyAuthorizedSlasher {
        StakeInfo storage info = _stakes[agentId];
        require(info.staked > 0, "no stake");

        uint256 actualSlash = amount > info.staked ? info.staked : amount;
        info.staked -= actualSlash;
        info.totalSlashed += actualSlash;

        // Transfer slashed tokens to caller (which will distribute via RewardPool)
        token.safeTransfer(msg.sender, actualSlash);

        // Deactivate if below minimum
        if (info.active && info.staked < MINIMUM_STAKE) {
            info.active = false;
            _removeActiveAgent(agentId);
            emit AgentDeactivated(agentId);
        }

        emit Slashed(agentId, actualSlash, reason, info.staked);
    }

    /// @inheritdoc IStakingManager
    function getStake(uint256 agentId) external view returns (uint256 staked, uint256 slashed, bool active) {
        StakeInfo storage info = _stakes[agentId];
        return (info.staked, info.totalSlashed, info.active);
    }

    /// @inheritdoc IStakingManager
    function isActive(uint256 agentId) external view returns (bool) {
        return _stakes[agentId].active;
    }

    /// @inheritdoc IStakingManager
    function minimumStake() external pure returns (uint256) {
        return MINIMUM_STAKE;
    }

    /// @inheritdoc IStakingManager
    function activeAgentCount() external view returns (uint256) {
        return _activeAgents.length;
    }

    /// @inheritdoc IStakingManager
    function activeAgentAt(uint256 index) external view returns (uint256) {
        require(index < _activeAgents.length, "index out of bounds");
        return _activeAgents[index];
    }

    /// @notice Get all active agent IDs
    function getActiveAgents() external view returns (uint256[] memory) {
        return _activeAgents;
    }

    // --- Internal ---

    function _addActiveAgent(uint256 agentId) internal {
        if (_activeAgentIndex[agentId] == 0) {
            _activeAgents.push(agentId);
            _activeAgentIndex[agentId] = _activeAgents.length; // 1-based index
        }
    }

    function _removeActiveAgent(uint256 agentId) internal {
        uint256 indexPlusOne = _activeAgentIndex[agentId];
        if (indexPlusOne == 0) return;

        uint256 index = indexPlusOne - 1;
        uint256 lastIndex = _activeAgents.length - 1;

        if (index != lastIndex) {
            uint256 lastAgentId = _activeAgents[lastIndex];
            _activeAgents[index] = lastAgentId;
            _activeAgentIndex[lastAgentId] = indexPlusOne;
        }

        _activeAgents.pop();
        _activeAgentIndex[agentId] = 0;
    }
}
