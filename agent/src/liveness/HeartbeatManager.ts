import { P2PNode } from '../p2p/Node.js';
import { TOPICS } from '../p2p/Topics.js';
import type { HeartbeatMessage } from '../types/messages.js';
import type { ContractClient } from '../chain/ContractClient.js';
import pino from 'pino';

const logger = pino({ name: 'HeartbeatManager' });

export class HeartbeatManager {
  private p2pNode: P2PNode;
  private contractClient: ContractClient;
  private agentId: number;
  private intervalMs: number;
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(p2pNode: P2PNode, contractClient: ContractClient, agentId: number, intervalMs: number = 300000) {
    this.p2pNode = p2pNode;
    this.contractClient = contractClient;
    this.agentId = agentId;
    this.intervalMs = intervalMs;
  }

  async start(): Promise<void> {
    // Send initial heartbeat
    await this.sendHeartbeat();

    // Schedule periodic heartbeats
    this.timer = setInterval(async () => {
      try {
        await this.sendHeartbeat();
      } catch (err) {
        logger.error({ err }, 'Failed to send heartbeat');
      }
    }, this.intervalMs);

    logger.info({ agentId: this.agentId, intervalMs: this.intervalMs }, 'Heartbeat manager started');
  }

  async sendHeartbeat(): Promise<void> {
    const blockNumber = await this.contractClient.getBlockNumber();
    const timestamp = Math.floor(Date.now() / 1000);

    const message: HeartbeatMessage = {
      type: 'heartbeat',
      agentId: this.agentId,
      timestamp,
      blockNumber: Number(blockNumber),
      signature: '0x', // Simplified for MVP
      attestation: undefined,
    };

    await this.p2pNode.publish(TOPICS.HEARTBEAT, message);
    logger.debug({ agentId: this.agentId, blockNumber: Number(blockNumber) }, 'Heartbeat sent');
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
      logger.info('Heartbeat manager stopped');
    }
  }
}
