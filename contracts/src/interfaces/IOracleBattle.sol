// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "./IOracleRequestManager.sol";

/// @title IOracleBattle — Oracle battle game interface
interface IOracleBattle {
    enum BattleStatus {
        InProgress,   // Oracle executing
        Completed,    // Finished, rewards distributed
        Failed        // Oracle failed
    }

    /// @notice EIP-712 struct for participant signatures
    struct BattleParticipation {
        bytes32 gameKey;          // Off-chain game identifier
        address participant;      // Participant address
        bool prediction;          // true = YES/UP, false = NO/DOWN
        uint256 nonce;           // Prevent replay attacks
        uint256 deadline;        // Signature expiration
    }

    /// @notice On-chain battle game state
    struct BattleGame {
        uint256 gameId;
        bytes32 gameKey;            // Off-chain game identifier
        address creator;
        string prompt;
        uint256 executeAt;          // Oracle execution time
        uint256 betAmount;          // Fixed betting amount per participant
        IOracleRequestManager.ResponseFormat responseFormat; // YES_NO or UP_DOWN
        BattleStatus status;
        
        address[] participants;     // Participant addresses
        bool[] predictions;         // true = YES/UP, false = NO/DOWN
        
        uint256 oracleRequestId;    // Connected oracle request ID
        string result;              // Oracle result ("YES", "NO", "UP", "DOWN")
        bool rewardsDistributed;    // Whether rewards have been distributed
    }

    /// @notice Game creation parameters
    struct BattleParams {
        bytes32 gameKey;           // Off-chain identifier
        string prompt;             // Oracle prompt
        uint256 executeAt;         // When to execute oracle
        uint256 betAmount;         // Betting amount per participant
        IOracleRequestManager.ResponseFormat responseFormat;
        uint256 deadline;          // Signature deadline
        uint256 disputeWindow;     // Oracle dispute window
    }

    /// @notice ERC-2612 permit signature components
    struct PermitSignature {
        uint256 deadline;
        uint8 v;
        bytes32 r;
        bytes32 s;
    }

    // Events
    event BattleCreated(
        uint256 indexed gameId,
        bytes32 indexed gameKey,
        address indexed creator,
        string prompt,
        uint256 executeAt,
        uint256 betAmount,
        uint256 participantCount
    );

    event BattleCompleted(
        uint256 indexed gameId,
        bytes32 indexed gameKey,
        string result,
        uint256 winnerCount,
        uint256 rewardPerWinner
    );

    event RewardsClaimed(
        uint256 indexed gameId,
        address indexed participant,
        uint256 amount
    );

    /// @notice Create and start a battle game with participant signatures
    /// @param params Game parameters
    /// @param participations Array of participation structs
    /// @param signatures Array of EIP-712 signatures
    /// @param permits Array of ERC-2612 permit signatures for gasless token approval
    function createAndStartBattle(
        BattleParams calldata params,
        BattleParticipation[] calldata participations,
        bytes[] calldata signatures,
        PermitSignature[] calldata permits
    ) external returns (uint256 gameId);

    /// @notice Distribute rewards based on oracle result (called after oracle finalization)
    /// @param gameId The battle game ID
    function distributeBattleRewards(uint256 gameId) external;

    /// @notice Claim rewards for a specific game
    /// @param gameId The battle game ID
    function claimBattleRewards(uint256 gameId) external;

    /// @notice Get battle game details
    /// @param gameId The battle game ID
    function getBattleGame(uint256 gameId) external view returns (BattleGame memory);

    /// @notice Get participant's reward for a specific game
    /// @param gameId The battle game ID
    /// @param participant Participant address
    function getPendingRewards(uint256 gameId, address participant) external view returns (uint256);

    /// @notice Check if oracle result matches a prediction
    /// @param result Oracle result string
    /// @param prediction Participant prediction (true = YES/UP, false = NO/DOWN)
    function isWinningPrediction(string calldata result, bool prediction) external pure returns (bool);

    /// @notice Get the EIP-712 domain separator
    function DOMAIN_SEPARATOR() external view returns (bytes32);

    /// @notice Get typed hash for BattleParticipation struct
    function getBattleParticipationHash(BattleParticipation calldata participation) external pure returns (bytes32);
}