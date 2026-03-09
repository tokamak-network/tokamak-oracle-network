import type { P2PMessage, JudgmentMessage, HeartbeatMessage, VoteMessage } from '../types/messages.js';
import { TOPICS } from './Topics.js';
import pino from 'pino';

const logger = pino({ name: 'MessageHandler' });

export interface JudgmentCollector {
  // requestId → resultHash → list of judgments
  collected: Map<number, Map<string, JudgmentMessage[]>>;
}

export class MessageHandler {
  // requestId → resultHash → JudgmentMessage[]
  private judgments: Map<number, Map<string, JudgmentMessage[]>> = new Map();

  // agentId → last heartbeat timestamp
  private heartbeats: Map<number, number> = new Map();

  // disputeId → VoteMessage[]
  private votes: Map<number, VoteMessage[]> = new Map();

  private myAgentId: number;

  constructor(myAgentId: number) {
    this.myAgentId = myAgentId;
  }

  handleMessage(topic: string, message: P2PMessage): void {
    switch (message.type) {
      case 'judgment':
        this.handleJudgment(message);
        break;
      case 'heartbeat':
        this.handleHeartbeat(message);
        break;
      case 'vote':
        this.handleVote(message);
        break;
      case 'dispute':
        logger.info({ disputeId: message.disputeId }, 'Received dispute notification');
        break;
    }
  }

  private handleJudgment(msg: JudgmentMessage): void {
    if (msg.agentId === this.myAgentId) return; // Ignore own messages

    if (!this.judgments.has(msg.requestId)) {
      this.judgments.set(msg.requestId, new Map());
    }
    const requestMap = this.judgments.get(msg.requestId)!;
    if (!requestMap.has(msg.resultHash)) {
      requestMap.set(msg.resultHash, []);
    }

    // Dedup by agentId
    const list = requestMap.get(msg.resultHash)!;
    if (!list.find((j) => j.agentId === msg.agentId)) {
      list.push(msg);
      logger.info(
        { requestId: msg.requestId, agentId: msg.agentId, resultHash: msg.resultHash.slice(0, 10) },
        'Collected judgment',
      );
    }
  }

  private handleHeartbeat(msg: HeartbeatMessage): void {
    this.heartbeats.set(msg.agentId, msg.timestamp);
  }

  private handleVote(msg: VoteMessage): void {
    if (!this.votes.has(msg.disputeId)) {
      this.votes.set(msg.disputeId, []);
    }
    const list = this.votes.get(msg.disputeId)!;
    if (!list.find((v) => v.agentId === msg.agentId)) {
      list.push(msg);
    }
  }

  /// Get all judgments for a request grouped by resultHash
  getJudgmentsForRequest(requestId: number): Map<string, JudgmentMessage[]> {
    return this.judgments.get(requestId) || new Map();
  }

  /// Check if quorum is reached for any result
  checkQuorum(requestId: number, quorumRequired: number): { reached: boolean; resultHash: string; judgments: JudgmentMessage[] } {
    const requestMap = this.judgments.get(requestId);
    if (!requestMap) return { reached: false, resultHash: '', judgments: [] };

    for (const [hash, msgs] of requestMap) {
      // +1 for own judgment that matches this hash
      if (msgs.length + 1 >= quorumRequired) {
        return { reached: true, resultHash: hash, judgments: msgs };
      }
    }

    return { reached: false, resultHash: '', judgments: [] };
  }

  /// Get heartbeat status for all known agents
  getHeartbeats(): Map<number, number> {
    return new Map(this.heartbeats);
  }

  /// Get inactive agents (no heartbeat for > threshold seconds)
  getInactiveAgents(thresholdSecs: number): number[] {
    const now = Math.floor(Date.now() / 1000);
    const inactive: number[] = [];
    for (const [agentId, lastTs] of this.heartbeats) {
      if (agentId !== this.myAgentId && now - lastTs > thresholdSecs) {
        inactive.push(agentId);
      }
    }
    return inactive;
  }

  /// Clear data for a finalized request
  clearRequest(requestId: number): void {
    this.judgments.delete(requestId);
  }
}
