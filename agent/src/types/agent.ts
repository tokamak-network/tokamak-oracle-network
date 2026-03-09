/// Agent-related types

export interface AgentConfig {
  // Identity
  agentId: number;
  privateKey: `0x${string}`;

  // Chain
  rpcUrl: string;
  chainId: number;

  // Contract addresses
  contracts: {
    identityRegistry: `0x${string}`;
    stakingManager: `0x${string}`;
    oracleRequestManager: `0x${string}`;
    disputeResolution: `0x${string}`;
    livenessMonitor: `0x${string}`;
    rewardPool: `0x${string}`;
    tonToken: `0x${string}`;
  };

  // P2P
  p2p: {
    listenPort: number;
    bootstrapPeers: string[];
    dialPeers: string[];
  };

  // AI
  ai: {
    provider: 'openai' | 'ollama';
    model: string;
    apiKey?: string;
    ollamaUrl?: string;
  };

  // Timing
  heartbeatInterval: number; // ms
  judgmentTimeout: number; // ms
}

export enum AgentState {
  Initializing = 'initializing',
  Registered = 'registered',
  Staked = 'staked',
  Active = 'active',
  Judging = 'judging',
  Voting = 'voting',
  Stopped = 'stopped',
}

export interface PeerInfo {
  agentId: number;
  address: `0x${string}`;
  lastHeartbeat: number;
  lastSeen: number;
}
