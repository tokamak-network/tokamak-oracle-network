// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "../interfaces/IIdentityRegistry.sol";

/// @title IdentityRegistry — ERC-8004 Identity Registry (simplified for MVP)
/// @dev ERC-721 based agent identity management
contract IdentityRegistry is ERC721, Ownable, IIdentityRegistry {
    uint256 private _lastId;

    // agentId → agentURI
    mapping(uint256 => string) private _agentURIs;

    // agentId → agentWallet
    mapping(uint256 => address) private _agentWallets;

    // agentId → metadataKey → metadataValue
    mapping(uint256 => mapping(string => bytes)) private _metadata;

    // Reverse lookup: address → agentId (1-based, 0 means not found)
    mapping(address => uint256) private _addressToAgentId;
    // Track if address has agent (since agentId can be 0)
    mapping(address => bool) private _hasAgent;

    constructor() ERC721("AgentIdentity", "AGENT") Ownable(msg.sender) {}

    /// @inheritdoc IIdentityRegistry
    function register() external returns (uint256 agentId) {
        agentId = _lastId++;
        _mint(msg.sender, agentId);
        _agentWallets[agentId] = msg.sender;
        _addressToAgentId[msg.sender] = agentId;
        _hasAgent[msg.sender] = true;

        emit MetadataSet(agentId, "agentWallet", "agentWallet", abi.encodePacked(msg.sender));
        emit Registered(agentId, "", msg.sender);
    }

    /// @inheritdoc IIdentityRegistry
    function register(string memory agentURI) external returns (uint256 agentId) {
        agentId = _lastId++;
        _mint(msg.sender, agentId);
        _agentURIs[agentId] = agentURI;
        _agentWallets[agentId] = msg.sender;
        _addressToAgentId[msg.sender] = agentId;
        _hasAgent[msg.sender] = true;

        emit MetadataSet(agentId, "agentWallet", "agentWallet", abi.encodePacked(msg.sender));
        emit Registered(agentId, agentURI, msg.sender);
    }

    /// @inheritdoc IIdentityRegistry
    function register(string memory agentURI, MetadataEntry[] memory metadata) external returns (uint256 agentId) {
        agentId = _lastId++;
        _mint(msg.sender, agentId);
        _agentURIs[agentId] = agentURI;
        _agentWallets[agentId] = msg.sender;
        _addressToAgentId[msg.sender] = agentId;
        _hasAgent[msg.sender] = true;

        emit MetadataSet(agentId, "agentWallet", "agentWallet", abi.encodePacked(msg.sender));
        emit Registered(agentId, agentURI, msg.sender);

        for (uint256 i = 0; i < metadata.length; i++) {
            require(
                keccak256(bytes(metadata[i].metadataKey)) != keccak256(bytes("agentWallet")), "reserved key"
            );
            _metadata[agentId][metadata[i].metadataKey] = metadata[i].metadataValue;
            emit MetadataSet(agentId, metadata[i].metadataKey, metadata[i].metadataKey, metadata[i].metadataValue);
        }
    }

    /// @inheritdoc IIdentityRegistry
    function setAgentURI(uint256 agentId, string calldata newURI) external {
        require(ownerOf(agentId) == msg.sender, "not owner");
        _agentURIs[agentId] = newURI;
        emit URIUpdated(agentId, newURI, msg.sender);
    }

    /// @inheritdoc IIdentityRegistry
    function getAgentWallet(uint256 agentId) external view returns (address) {
        return _agentWallets[agentId];
    }

    /// @inheritdoc IIdentityRegistry
    function getMetadata(uint256 agentId, string memory metadataKey) external view returns (bytes memory) {
        return _metadata[agentId][metadataKey];
    }

    /// @inheritdoc IIdentityRegistry
    function setMetadata(uint256 agentId, string memory metadataKey, bytes memory metadataValue) external {
        require(ownerOf(agentId) == msg.sender, "not owner");
        require(keccak256(bytes(metadataKey)) != keccak256(bytes("agentWallet")), "reserved key");
        _metadata[agentId][metadataKey] = metadataValue;
        emit MetadataSet(agentId, metadataKey, metadataKey, metadataValue);
    }

    /// @inheritdoc IIdentityRegistry
    function getAgentIdByAddress(address wallet) external view returns (uint256) {
        require(_hasAgent[wallet], "no agent for address");
        return _addressToAgentId[wallet];
    }

    /// @inheritdoc IIdentityRegistry
    function agentExists(uint256 agentId) external view returns (bool) {
        return agentId < _lastId && _ownerOf(agentId) != address(0);
    }

    /// @inheritdoc IIdentityRegistry
    function totalAgents() external view returns (uint256) {
        return _lastId;
    }

    function tokenURI(uint256 tokenId) public view override(ERC721, IIdentityRegistry) returns (string memory) {
        _requireOwned(tokenId);
        return _agentURIs[tokenId];
    }

    function ownerOf(uint256 tokenId) public view override(ERC721, IIdentityRegistry) returns (address) {
        return super.ownerOf(tokenId);
    }

    /// @dev Override _update to make agent identity NFTs soulbound (non-transferable).
    ///      Transfers are blocked after minting because _agentWallets and _addressToAgentId
    ///      mappings are not updated on transfer, which would break identity-to-address lookups
    ///      and all access control that depends on getAgentWallet().
    function _update(address to, uint256 tokenId, address auth) internal override returns (address) {
        address from = _ownerOf(tokenId);
        // Allow minting (from == address(0)) and burning (to == address(0)), block transfers
        if (from != address(0) && to != address(0)) {
            revert("agent identity is soulbound");
        }
        return super._update(to, tokenId, auth);
    }
}
