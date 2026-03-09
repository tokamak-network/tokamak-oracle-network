/// P2P message types

export interface JudgmentMessage {
  type: 'judgment';
  requestId: number;
  agentId: number;
  resultHash: string;
  result: string; // base64 encoded
  signature: string;
  timestamp: number;
  attestation?: string;
}

export interface HeartbeatMessage {
  type: 'heartbeat';
  agentId: number;
  timestamp: number;
  blockNumber: number;
  signature: string;
  attestation?: string;
}

export interface DisputeMessage {
  type: 'dispute';
  disputeId: number;
  requestId: number;
  challengerAgentId: number;
  originalResultHash: string;
  challengerResultHash: string;
  votingDeadline: number;
}

export interface VoteMessage {
  type: 'vote';
  disputeId: number;
  agentId: number;
  support: boolean;
  signature: string;
}

export type P2PMessage = JudgmentMessage | HeartbeatMessage | DisputeMessage | VoteMessage;
