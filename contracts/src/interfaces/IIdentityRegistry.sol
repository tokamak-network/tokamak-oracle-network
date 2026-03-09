// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title IIdentityRegistry — ERC-8004 Identity Registry interface (simplified for MVP)
interface IIdentityRegistry {
    struct MetadataEntry {
        string metadataKey;
        bytes metadataValue;
    }

    /// @notice Register a new agent (no URI)
    function register() external returns (uint256 agentId);

    /// @notice Register a new agent with URI
    function register(string memory agentURI) external returns (uint256 agentId);

    /// @notice Register with URI and metadata
    function register(string memory agentURI, MetadataEntry[] memory metadata) external returns (uint256 agentId);

    /// @notice Set agent URI
    function setAgentURI(uint256 agentId, string calldata newURI) external;

    /// @notice Get agent wallet address
    function getAgentWallet(uint256 agentId) external view returns (address);

    /// @notice Get metadata
    function getMetadata(uint256 agentId, string memory metadataKey) external view returns (bytes memory);

    /// @notice Set metadata
    function setMetadata(uint256 agentId, string memory metadataKey, bytes memory metadataValue) external;

    /// @notice Get owner of agent
    function ownerOf(uint256 tokenId) external view returns (address);

    /// @notice Get token URI
    function tokenURI(uint256 tokenId) external view returns (string memory);

    /// @notice Reverse lookup: address → agentId (Tokamak extension)
    function getAgentIdByAddress(address wallet) external view returns (uint256);

    /// @notice Check if an agent exists
    function agentExists(uint256 agentId) external view returns (bool);

    /// @notice Total number of registered agents
    function totalAgents() external view returns (uint256);

    // Events
    event Registered(uint256 indexed agentId, string agentURI, address indexed owner);
    event URIUpdated(uint256 indexed agentId, string newURI, address indexed updatedBy);
    event MetadataSet(
        uint256 indexed agentId, string indexed indexedMetadataKey, string metadataKey, bytes metadataValue
    );
}
