/// Oracle-related types matching smart contract structures

export enum RequestStatus {
  Pending = 0,
  Submitted = 1,
  Disputed = 2,
  Finalized = 3,
  Failed = 4,
}

export interface OracleRequest {
  requestId: bigint;
  requester: `0x${string}`;
  queryHash: `0x${string}`;
  queryURI: string;
  quorumRequired: bigint;
  createdAt: bigint;
  deadline: bigint;
  disputeWindow: bigint;
  interval: bigint;
  status: RequestStatus;
}

export interface Judgment {
  requestId: bigint;
  agentId: bigint;
  resultHash: `0x${string}`;
  signature: `0x${string}`;
}

export enum DisputeStatus {
  Active = 0,
  OriginalWins = 1,
  ChallengerWins = 2,
  Expired = 3,
}

export interface Dispute {
  disputeId: bigint;
  requestId: bigint;
  challengerAgentId: bigint;
  originalResultHash: `0x${string}`;
  challengerResultHash: `0x${string}`;
  challengerResult: `0x${string}`;
  disputeStartTime: bigint;
  votingDeadline: bigint;
  status: DisputeStatus;
}

/**
 * Supported response format types for oracle requests.
 *   YES_NO  — Agent must answer exactly "YES" or "NO"
 *   UP_DOWN — Agent must answer exactly "UP" or "DOWN"
 */
export type ResponseFormatType = 'YES_NO' | 'UP_DOWN';

export interface QueryDocument {
  version: string;
  prompt: string;
  executionTime?: string;
  /** Structured response format for the oracle response */
  responseFormat?: ResponseFormatType;
  model?: {
    name: string;
    temperature: number;
    seed?: number;
  };
  context_sources?: string[];
  /** Set when the query is a preset (e.g. upbit-candle) */
  preset?: UpbitCandlePreset;
}

/** Upbit candle preset payload embedded in queryURI */
export interface UpbitCandlePreset {
  preset: 'upbit-candle';
  market: string;
  unit: number;
  targetTime: string; // ISO 8601 UTC
  targetPrice: number;
  usePreviousCloseAsTarget?: boolean;
  responseFormat: 'UP_DOWN';
  instruction: string;
}
