// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/IERC20Permit.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "../interfaces/IOracleBattle.sol";
import "../interfaces/IOracleRequestManager.sol";
import "../interfaces/IRewardPool.sol";

/// @title OracleBattle — Oracle battle game implementation
/// @dev Off-chain game creation with EIP-712 signatures, on-chain execution and reward distribution
contract OracleBattle is IOracleBattle, EIP712, Ownable {
    using SafeERC20 for IERC20;
    using ECDSA for bytes32;

    // Dependencies
    IERC20 public immutable token;
    IOracleRequestManager public immutable oracleRequestManager;
    IRewardPool public immutable rewardPool;

    // State
    uint256 private _nextGameId = 1;
    mapping(uint256 => BattleGame) private _games;
    mapping(bytes32 => bool) private _usedGameKeys;  // Prevent duplicate game keys
    mapping(uint256 => mapping(address => uint256)) private _pendingRewards; // gameId => participant => amount
    mapping(address => uint256) private _nonces; // Prevent replay attacks

    // Constants
    uint256 public constant TREASURY_FEE_BP = 1000; // 10% in basis points
    uint256 public constant BP_DENOMINATOR = 10000;

    // EIP-712 type hash
    bytes32 private constant BATTLE_PARTICIPATION_TYPEHASH = keccak256(
        "BattleParticipation(bytes32 gameKey,address participant,bool prediction,uint256 nonce,uint256 deadline)"
    );

    modifier onlyValidGame(uint256 gameId) {
        require(gameId > 0 && gameId < _nextGameId, "invalid game id");
        _;
    }

    constructor(
        address _token,
        address _oracleRequestManager,
        address _rewardPool
    ) EIP712("OracleBattle", "1") Ownable(msg.sender) {
        token = IERC20(_token);
        oracleRequestManager = IOracleRequestManager(_oracleRequestManager);
        rewardPool = IRewardPool(_rewardPool);
    }

    /// @inheritdoc IOracleBattle
    function getBattleParticipationHash(BattleParticipation calldata participation) 
        external 
        pure 
        returns (bytes32) 
    {
        return _getBattleParticipationHash(participation);
    }

    /// @inheritdoc IOracleBattle
    function DOMAIN_SEPARATOR() external view returns (bytes32) {
        return _domainSeparatorV4();
    }

    /// @notice Get current nonce for an address
    function getNonce(address account) external view returns (uint256) {
        return _nonces[account];
    }

    /// @inheritdoc IOracleBattle
    function getBattleGame(uint256 gameId) external view onlyValidGame(gameId) returns (BattleGame memory) {
        return _games[gameId];
    }

    /// @inheritdoc IOracleBattle
    function getPendingRewards(uint256 gameId, address participant) 
        external 
        view 
        onlyValidGame(gameId) 
        returns (uint256) 
    {
        return _pendingRewards[gameId][participant];
    }

    /// @inheritdoc IOracleBattle
    function isWinningPrediction(string calldata result, bool prediction) external pure returns (bool) {
        return _isWinningPrediction(result, prediction);
    }

    /// @notice Internal function to compute BattleParticipation struct hash
    function _getBattleParticipationHash(BattleParticipation calldata participation) 
        internal 
        pure 
        returns (bytes32) 
    {
        return keccak256(abi.encode(
            BATTLE_PARTICIPATION_TYPEHASH,
            participation.gameKey,
            participation.participant,
            participation.prediction,
            participation.nonce,
            participation.deadline
        ));
    }

    /// @notice Internal function to check if a prediction matches the oracle result
    function _isWinningPrediction(string calldata result, bool prediction) internal pure returns (bool) {
        bytes32 resultHash = keccak256(bytes(result));
        
        if (prediction) {
            // prediction = true means YES or UP
            return resultHash == keccak256(bytes("YES")) || resultHash == keccak256(bytes("UP"));
        } else {
            // prediction = false means NO or DOWN
            return resultHash == keccak256(bytes("NO")) || resultHash == keccak256(bytes("DOWN"));
        }
    }

    /// @notice Internal function to check if a prediction matches the oracle result (memory version)
    function _isWinningPredictionMemory(string memory result, bool prediction) internal pure returns (bool) {
        bytes32 resultHash = keccak256(bytes(result));
        
        if (prediction) {
            // prediction = true means YES or UP
            return resultHash == keccak256(bytes("YES")) || resultHash == keccak256(bytes("UP"));
        } else {
            // prediction = false means NO or DOWN
            return resultHash == keccak256(bytes("NO")) || resultHash == keccak256(bytes("DOWN"));
        }
    }

    /// @notice Verify EIP-712 signature for battle participation
    function _verifyParticipationSignature(
        BattleParticipation calldata participation,
        bytes calldata signature
    ) internal view returns (bool) {
        bytes32 structHash = _getBattleParticipationHash(participation);
        bytes32 digest = _hashTypedDataV4(structHash);
        
        address signer = digest.recover(signature);
        return signer == participation.participant;
    }

    /// @inheritdoc IOracleBattle
    function createAndStartBattle(
        BattleParams calldata params,
        BattleParticipation[] calldata participations,
        bytes[] calldata signatures,
        PermitSignature[] calldata permits
    ) external returns (uint256 gameId) {
        // Validate basic parameters
        require(participations.length >= 2, "minimum 2 participants required");
        require(participations.length == signatures.length, "signature count mismatch");
        require(participations.length == permits.length, "permit count mismatch");
        require(!_usedGameKeys[params.gameKey], "game key already used");
        require(params.executeAt > block.timestamp, "execution time must be in future");
        require(params.betAmount > 0, "bet amount must be positive");

        // Mark game key as used
        _usedGameKeys[params.gameKey] = true;

        // Create new game
        gameId = _nextGameId++;
        BattleGame storage game = _games[gameId];
        game.gameId = gameId;
        game.gameKey = params.gameKey;
        game.creator = msg.sender;
        game.prompt = params.prompt;
        game.executeAt = params.executeAt;
        game.betAmount = params.betAmount;
        game.responseFormat = params.responseFormat;
        game.status = BattleStatus.InProgress;

        // Verify signatures, execute permits, and collect participants
        for (uint256 i = 0; i < participations.length; i++) {
            BattleParticipation calldata participation = participations[i];
            
            // Validate participation
            require(participation.gameKey == params.gameKey, "game key mismatch");
            require(participation.deadline >= params.deadline, "participation deadline mismatch");
            require(participation.deadline >= block.timestamp, "signature expired");
            require(participation.nonce == _nonces[participation.participant], "invalid nonce");

            // Verify EIP-712 signature
            require(
                _verifyParticipationSignature(participation, signatures[i]),
                "invalid signature"
            );

            // Increment nonce to prevent replay
            _nonces[participation.participant]++;

            // Add to game
            game.participants.push(participation.participant);
            game.predictions.push(participation.prediction);

            // Execute ERC-2612 permit (gasless approve from participant)
            IERC20Permit(address(token)).permit(
                participation.participant,
                address(this),
                params.betAmount,
                permits[i].deadline,
                permits[i].v,
                permits[i].r,
                permits[i].s
            );

            // Transfer bet amount from participant to this contract (escrow)
            token.safeTransferFrom(participation.participant, address(this), params.betAmount);
        }

        // Create oracle request (need to approve registration fee)
        uint256 registrationFee = 10 * 10**18; // 10 TON registration fee
        token.approve(address(oracleRequestManager), registrationFee);
        
        game.oracleRequestId = oracleRequestManager.createRequest(
            params.prompt,
            keccak256(bytes(params.prompt)),
            params.responseFormat,
            3, // Default quorum of 3 agents
            params.executeAt,
            params.executeAt + 1 hours, // Default 1 hour execution window
            params.disputeWindow
        );

        emit BattleCreated(
            gameId,
            params.gameKey,
            msg.sender,
            params.prompt,
            params.executeAt,
            params.betAmount,
            participations.length
        );
    }

    /// @inheritdoc IOracleBattle
    function distributeBattleRewards(uint256 gameId) external onlyValidGame(gameId) {
        BattleGame storage game = _games[gameId];
        require(game.status == BattleStatus.InProgress, "game not in progress");
        require(!game.rewardsDistributed, "rewards already distributed");

        // Get oracle result
        IOracleRequestManager.OracleRequest memory oracleRequest = oracleRequestManager.getRequest(game.oracleRequestId);
        require(oracleRequest.status == IOracleRequestManager.RequestStatus.Finalized, "oracle not finalized");
        
        // Get the result string from oracle (resultBytes is abi.encode(string))
        (, bytes memory resultBytes,,) = oracleRequestManager.getSubmittedResult(game.oracleRequestId);
        game.result = abi.decode(resultBytes, (string));
        require(bytes(game.result).length > 0, "empty oracle result");

        // Calculate winners and distribute rewards
        // Note: 10 TON oracle registration fee was already deducted during createAndStartBattle
        uint256 oracleRegistrationFee = 10 * 10**18;
        uint256 totalEscrowed = game.participants.length * game.betAmount;
        uint256 distributable = totalEscrowed - oracleRegistrationFee;
        uint256 treasuryFee = (distributable * TREASURY_FEE_BP) / BP_DENOMINATOR;
        uint256 prizePool = distributable - treasuryFee;

        // Count winners
        uint256 winnerCount = 0;
        for (uint256 i = 0; i < game.participants.length; i++) {
            if (_isWinningPredictionMemory(game.result, game.predictions[i])) {
                winnerCount++;
            }
        }

        uint256 rewardPerWinner = 0;
        if (winnerCount > 0) {
            rewardPerWinner = prizePool / winnerCount;
            
            // Distribute rewards to winners
            for (uint256 i = 0; i < game.participants.length; i++) {
                if (_isWinningPredictionMemory(game.result, game.predictions[i])) {
                    _pendingRewards[gameId][game.participants[i]] = rewardPerWinner;
                }
            }
        }
        // If no winners (shouldn't happen in YES/NO or UP/DOWN), treasury keeps everything

        // Send treasury fee to RewardPool
        if (treasuryFee > 0) {
            token.approve(address(rewardPool), treasuryFee);
            rewardPool.depositToTreasury(treasuryFee, "OracleBattle fee");
        }

        // Update game state
        game.status = BattleStatus.Completed;
        game.rewardsDistributed = true;

        emit BattleCompleted(gameId, game.gameKey, game.result, winnerCount, rewardPerWinner);
    }

    /// @inheritdoc IOracleBattle
    function claimBattleRewards(uint256 gameId) external onlyValidGame(gameId) {
        BattleGame storage game = _games[gameId];
        require(game.status == BattleStatus.Completed, "game not completed");
        require(game.rewardsDistributed, "rewards not distributed yet");

        uint256 amount = _pendingRewards[gameId][msg.sender];
        require(amount > 0, "no rewards to claim");

        // Clear pending reward and transfer
        _pendingRewards[gameId][msg.sender] = 0;
        token.safeTransfer(msg.sender, amount);

        emit RewardsClaimed(gameId, msg.sender, amount);
    }

    /// @notice Emergency function to handle oracle failures
    function handleOracleFailure(uint256 gameId) external onlyOwner onlyValidGame(gameId) {
        BattleGame storage game = _games[gameId];
        require(game.status == BattleStatus.InProgress, "game not in progress");

        // Check if oracle actually failed
        IOracleRequestManager.OracleRequest memory oracleRequest = oracleRequestManager.getRequest(game.oracleRequestId);
        require(oracleRequest.status == IOracleRequestManager.RequestStatus.Failed, "oracle not failed");

        // Refund all participants
        for (uint256 i = 0; i < game.participants.length; i++) {
            token.safeTransfer(game.participants[i], game.betAmount);
        }

        game.status = BattleStatus.Failed;
    }
}