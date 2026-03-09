import { type PublicClient, type WatchContractEventReturnType, parseAbiItem } from 'viem';
import type { AgentConfig } from '../types/agent.js';
import { OracleRequestManagerABI, DisputeResolutionABI } from './abis.js';
import pino from 'pino';

const logger = pino({ name: 'EventListener' });

export type EventHandler = (event: any) => void | Promise<void>;

export class EventListener {
  private config: AgentConfig;
  private publicClient: PublicClient;
  private unwatchers: WatchContractEventReturnType[] = [];

  constructor(config: AgentConfig, publicClient: PublicClient) {
    this.config = config;
    this.publicClient = publicClient;
  }

  onOracleRequestCreated(handler: EventHandler): void {
    const unwatch = this.publicClient.watchContractEvent({
      address: this.config.contracts.oracleRequestManager,
      abi: OracleRequestManagerABI,
      eventName: 'OracleRequestCreated',
      onLogs: (logs) => {
        for (const log of logs) {
          logger.info(
            {
              requestId: (log as any).args?.requestId?.toString(),
              startTime: (log as any).args?.startTime?.toString(),
            },
            'OracleRequestCreated event',
          );
          handler((log as any).args);
        }
      },
    });
    this.unwatchers.push(unwatch);
  }

  onResultSubmitted(handler: EventHandler): void {
    const unwatch = this.publicClient.watchContractEvent({
      address: this.config.contracts.oracleRequestManager,
      abi: OracleRequestManagerABI,
      eventName: 'ResultSubmitted',
      onLogs: (logs) => {
        for (const log of logs) {
          logger.info({ requestId: (log as any).args?.requestId?.toString() }, 'ResultSubmitted event');
          handler((log as any).args);
        }
      },
    });
    this.unwatchers.push(unwatch);
  }

  onDissentSubmitted(handler: EventHandler): void {
    const unwatch = this.publicClient.watchContractEvent({
      address: this.config.contracts.disputeResolution,
      abi: DisputeResolutionABI,
      eventName: 'DissentSubmitted',
      onLogs: (logs) => {
        for (const log of logs) {
          logger.info({ disputeId: (log as any).args?.disputeId?.toString() }, 'DissentSubmitted event');
          handler((log as any).args);
        }
      },
    });
    this.unwatchers.push(unwatch);
  }

  onDisputeResolved(handler: EventHandler): void {
    const unwatch = this.publicClient.watchContractEvent({
      address: this.config.contracts.disputeResolution,
      abi: DisputeResolutionABI,
      eventName: 'DisputeResolved',
      onLogs: (logs) => {
        for (const log of logs) {
          logger.info({ disputeId: (log as any).args?.disputeId?.toString() }, 'DisputeResolved event');
          handler((log as any).args);
        }
      },
    });
    this.unwatchers.push(unwatch);
  }

  stop(): void {
    for (const unwatch of this.unwatchers) {
      unwatch();
    }
    this.unwatchers = [];
    logger.info('Event listeners stopped');
  }
}
