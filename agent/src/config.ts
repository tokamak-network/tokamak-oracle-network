import dotenv from 'dotenv';
import type { AgentConfig } from './types/agent.js';

dotenv.config();

export function loadConfig(agentIndex: number = 0): AgentConfig {
  // Default private keys for local Anvil testing (DO NOT USE IN PRODUCTION)
  const defaultKeys: `0x${string}`[] = [
    '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80',
    '0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d',
    '0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a',
    '0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6',
    '0x47e179ec197488593b187f80a00eb0da91f1b9d0b13f8733639f19c30a34926a',
  ];

  const privateKey = (process.env.PRIVATE_KEY as `0x${string}`) || defaultKeys[agentIndex];
  const rpcUrl = process.env.RPC_URL || 'http://127.0.0.1:8545';

  return {
    agentId: -1, // Will be set after registration
    privateKey,
    rpcUrl,
    chainId: Number(process.env.CHAIN_ID || '31337'),

    contracts: {
      identityRegistry: (process.env.IDENTITY_REGISTRY || '0x0') as `0x${string}`,
      stakingManager: (process.env.STAKING_MANAGER || '0x0') as `0x${string}`,
      oracleRequestManager: (process.env.ORACLE_REQUEST_MANAGER || '0x0') as `0x${string}`,
      disputeResolution: (process.env.DISPUTE_RESOLUTION || '0x0') as `0x${string}`,
      livenessMonitor: (process.env.LIVENESS_MONITOR || '0x0') as `0x${string}`,
      rewardPool: (process.env.REWARD_POOL || '0x0') as `0x${string}`,
      tonToken: (process.env.TON_TOKEN || '0x0') as `0x${string}`,
    },

    p2p: {
      listenPort: 4001 + agentIndex,
      bootstrapPeers: process.env.BOOTSTRAP_PEERS?.split(',').filter(Boolean) || [],
      dialPeers: process.env.DIAL_PEERS?.split(',').filter(Boolean) || [],
    },

    ai: {
      provider: (process.env.AI_PROVIDER as 'openai' | 'ollama') || 'openai',
      model: process.env.AI_MODEL || 'glm-5:cloud',
      apiKey: process.env.OPENAI_API_KEY,
      ollamaUrl: process.env.OLLAMA_URL || 'http://localhost:11434',
    },

    heartbeatInterval: Number(process.env.HEARTBEAT_INTERVAL || '300000'), // 5 min
    judgmentTimeout: Number(process.env.JUDGMENT_TIMEOUT || '60000'), // 60 sec
  };
}
