import type { AgentConfig } from '../types/agent.js';
import { AgentState } from '../types/agent.js';
import type { QueryDocument, ResponseFormatType } from '../types/oracle.js';
import { ContractClient } from '../chain/ContractClient.js';
import { EventListener } from '../chain/EventListener.js';
import { P2PNode } from '../p2p/Node.js';
import { MessageHandler } from '../p2p/MessageHandler.js';
import { JudgmentEngine } from './JudgmentEngine.js';
import { HeartbeatManager } from '../liveness/HeartbeatManager.js';
import { MockTEEProvider } from '../tee/MockTEEProvider.js';
import type { IInferenceProvider } from '../ai/IInferenceProvider.js';
import { OpenAIProvider } from '../ai/OpenAIProvider.js';
import { OllamaProvider } from '../ai/OllamaProvider.js';
import { TOPICS } from '../p2p/Topics.js';
import pino from 'pino';

const logger = pino({ name: 'Agent' });

export class Agent {
  private config: AgentConfig;
  private state: AgentState = AgentState.Initializing;

  // Core components
  private contractClient: ContractClient;
  private eventListener: EventListener;
  private p2pNode: P2PNode;
  private messageHandler: MessageHandler;
  private judgmentEngine: JudgmentEngine;
  private heartbeatManager: HeartbeatManager;
  private teeProvider: MockTEEProvider;
  private inferenceProvider: IInferenceProvider;

  // Tracking active judgments
  private activeJudgments: Map<
    number,
    { resultHash: `0x${string}`; resultBytes: `0x${string}`; signature: `0x${string}`; quorum: number }
  > = new Map();

  // Polling interval for quorum check
  private quorumCheckTimer: ReturnType<typeof setInterval> | null = null;

  // [Fix 2.5] Track requests where stagger delay has already been applied (once per quorum reached)
  private submissionStaggerApplied: Set<number> = new Set();

  constructor(config: AgentConfig) {
    this.config = config;

    // Initialize components
    this.contractClient = new ContractClient(config);
    this.p2pNode = new P2PNode(config.p2p.listenPort, config.p2p.bootstrapPeers, config.p2p.dialPeers);
    this.messageHandler = new MessageHandler(config.agentId);
    this.teeProvider = new MockTEEProvider();

    // Initialize AI provider
    if (config.ai.provider === 'openai' && config.ai.apiKey) {
      this.inferenceProvider = new OpenAIProvider(config.ai.apiKey, config.ai.model);
    } else {
      this.inferenceProvider = new OllamaProvider(config.ai.ollamaUrl, config.ai.model);
    }

    this.judgmentEngine = new JudgmentEngine(
      this.inferenceProvider,
      this.contractClient,
      this.p2pNode,
      this.messageHandler,
      config.agentId,
    );

    this.eventListener = new EventListener(config, this.contractClient.publicClient);
    this.heartbeatManager = new HeartbeatManager(
      this.p2pNode,
      this.contractClient,
      config.agentId,
      config.heartbeatInterval,
    );
  }

  async start(): Promise<void> {
    logger.info({ agentId: this.config.agentId }, 'Starting agent...');

    // 1. Start P2P node
    await this.p2pNode.start();
    this.p2pNode.onMessage((topic, msg) => this.messageHandler.handleMessage(topic, msg));

    // 1.5. Resolve on-chain agentId from IdentityRegistry
    try {
      const onChainId = await this.contractClient.getAgentIdByAddress(this.contractClient.account.address);
      if (Number(onChainId) !== this.config.agentId) {
        logger.warn(
          { configAgentId: this.config.agentId, onChainAgentId: Number(onChainId) },
          'AGENT_ID mismatch — overriding with on-chain value',
        );
        this.config.agentId = Number(onChainId);
        this.judgmentEngine = new JudgmentEngine(
          this.inferenceProvider,
          this.contractClient,
          this.p2pNode,
          this.messageHandler,
          this.config.agentId,
        );
      }
    } catch (err) {
      logger.error({ err }, 'Failed to resolve on-chain agentId — using configured value');
    }

    // 2. Start event listeners
    this.setupEventListeners();

    // 3. Sync existing pending requests from chain (Fix 2.2)
    await this.syncPendingRequests();

    // 4. Start heartbeat
    await this.heartbeatManager.start();

    // 5. Start quorum check polling
    this.quorumCheckTimer = setInterval(() => {
      this.checkQuorums();
      logger.info({ peerCount: this.p2pNode.getPeerCount() }, 'P2P Status');
    }, 10000);

    this.state = AgentState.Active;
    logger.info(
      {
        agentId: this.config.agentId,
        address: this.contractClient.account.address,
        p2pPort: this.config.p2p.listenPort,
      },
      'Agent is active',
    );
  }

  /**
   * [Fix 2.2] Scan the OracleRequestManager for all existing Pending requests
   * that may have been created while this agent was offline. This ensures the
   * agent participates in quorum even after restarts or network outages.
   */
  private async syncPendingRequests(): Promise<void> {
    try {
      const totalRequests = Number(await this.contractClient.getRequestCount());
      if (totalRequests === 0) {
        logger.info('No existing requests to sync');
        return;
      }

      logger.info({ totalRequests }, 'Scanning for existing Pending requests...');
      let syncedCount = 0;

      for (let i = 0; i < totalRequests; i++) {
        try {
          const req = await this.contractClient.getRequest(BigInt(i));

          // The getRequest return may be a tuple or an object depending on ABI decoding
          const status = Number(req.status ?? (req as any)[11]);

          // Only process Pending requests (status == 0)
          if (status !== 0) continue;

          const requestId = BigInt(req.requestId ?? (req as any)[0]);
          const queryURI: string = req.queryURI ?? (req as any)[3];
          const quorumRequired = Number(req.quorumRequired ?? (req as any)[4]);
          const startTime = Number(req.startTime ?? (req as any)[6]);
          const deadline = Number(req.deadline ?? (req as any)[7]);

          // Skip if deadline already passed
          const now = Math.floor(Date.now() / 1000);
          if (now > deadline) continue;

          // Skip if we already have a judgment for this request
          if (this.activeJudgments.has(Number(requestId))) continue;

          logger.info(
            { requestId: Number(requestId), queryURI: queryURI.slice(0, 80), quorumRequired },
            'Syncing pending request',
          );

          const responseFormat = Number(req.responseFormat ?? (req as any)[9]);

          // Re-use the same handling logic as new event
          await this.handleNewRequest({
            requestId,
            queryURI,
            quorumRequired,
            startTime,
            responseFormat,
          });

          syncedCount++;
        } catch (err) {
          logger.error({ err, requestId: i }, 'Error syncing request');
        }
      }

      logger.info({ syncedCount, totalRequests }, 'Pending request sync complete');
    } catch (err) {
      logger.error({ err }, 'Failed to sync pending requests (non-fatal, continuing)');
    }
  }

  private setupEventListeners(): void {
    // Listen for new oracle requests
    this.eventListener.onOracleRequestCreated(async (event: any) => {
      try {
        await this.handleNewRequest(event);
      } catch (err) {
        logger.error({ err, requestId: event.requestId?.toString() }, 'Error handling new request');
      }
    });

    // Listen for dispute events
    this.eventListener.onDissentSubmitted(async (event: any) => {
      try {
        await this.handleDispute(event);
      } catch (err) {
        logger.error({ err, disputeId: event.disputeId?.toString() }, 'Error handling dispute');
      }
    });
  }

  private async handleNewRequest(event: any): Promise<void> {
    const requestId = BigInt(event.requestId);
    const queryURI: string = event.queryURI;
    const quorumRequired = Number(event.quorumRequired);
    const startTime = Number(event.startTime);
    // responseFormat: 0 = YesNo, 1 = UpDown (from on-chain enum)
    const responseFormat = event.responseFormat !== undefined ? Number(event.responseFormat) : undefined;

    const now = Math.floor(Date.now() / 1000);
    const delay = startTime - now;

    if (delay > 0) {
      logger.info(
        { requestId: Number(requestId), startTime, delay },
        'Request scheduled for future execution. Waiting...',
      );
      setTimeout(() => {
        this.executeTask(requestId, queryURI, quorumRequired, responseFormat).catch((err) => {
          logger.error({ err, requestId: Number(requestId) }, 'Scheduled task execution failed');
        });
      }, delay * 1000);
    } else {
      await this.executeTask(requestId, queryURI, quorumRequired, responseFormat);
    }
  }

  private async executeTask(requestId: bigint, queryURI: string, quorumRequired: number, onChainResponseFormat?: number): Promise<void> {
    logger.info({ requestId: Number(requestId), queryURI, quorumRequired, onChainResponseFormat }, 'Executing oracle request');

    // Fetch query document (pass on-chain responseFormat for plain-text queryURIs)
    const queryDocument = await this.fetchQueryDocument(queryURI, onChainResponseFormat);
    if (!queryDocument) {
      logger.error({ requestId: Number(requestId), queryURI }, 'Failed to fetch query document');
      return;
    }

    // Execute judgment
    this.state = AgentState.Judging;
    try {
      const { result, resultBytes, resultHash, signature } = await this.judgmentEngine.executeJudgment(
        requestId,
        queryDocument,
      );

      // Track for quorum checking
      this.activeJudgments.set(Number(requestId), {
        resultHash,
        resultBytes,
        signature,
        quorum: quorumRequired,
      });
    } catch (err) {
      logger.error({ err, requestId: Number(requestId) }, 'Judgment execution failed');
    } finally {
      this.state = AgentState.Active;
    }
  }

  private async handleDispute(event: any): Promise<void> {
    const disputeId = BigInt(event.disputeId);
    const requestId = BigInt(event.requestId);
    const originalResultHash: `0x${string}` = event.originalResultHash;

    logger.info({ disputeId: Number(disputeId), requestId: Number(requestId) }, 'Dispute detected, evaluating...');

    this.state = AgentState.Voting;

    // Check if our judgment matches the original
    let myJudgment = this.activeJudgments.get(Number(requestId));

    // [Fix 2.1] If we have no local judgment, re-execute inference instead of blindly supporting original.
    // Blindly defaulting to support=true would allow a malicious submitter to have its
    // fraudulent result upheld by honest agents that simply missed the original request.
    if (!myJudgment) {
      logger.warn(
        { requestId: Number(requestId), disputeId: Number(disputeId) },
        'No local judgment found for disputed request — re-executing inference before voting',
      );

      try {
        // Fetch the request from chain to get queryURI, quorumRequired, and responseFormat
        const onChainRequest = await this.contractClient.getRequest(requestId);
        const queryURI: string = onChainRequest.queryURI ?? (onChainRequest as any)[3];
        const quorumRequired: number = Number(onChainRequest.quorumRequired ?? (onChainRequest as any)[4]);
        const chainResponseFormat: number = Number(onChainRequest.responseFormat ?? (onChainRequest as any)[9]);

        const queryDocument = await this.fetchQueryDocument(queryURI, chainResponseFormat);
        if (queryDocument) {
          const { resultHash, resultBytes, signature } = await this.judgmentEngine.executeJudgment(
            requestId,
            queryDocument,
          );

          myJudgment = { resultHash, resultBytes, signature, quorum: quorumRequired };
          this.activeJudgments.set(Number(requestId), myJudgment);
          logger.info(
            { requestId: Number(requestId), resultHash: resultHash.slice(0, 10) },
            'Re-executed judgment for dispute voting',
          );
        }
      } catch (err) {
        logger.error(
          { err, requestId: Number(requestId), disputeId: Number(disputeId) },
          'Failed to re-execute judgment for dispute — abstaining from vote',
        );
      }

      // If re-execution also failed, abstain entirely
      if (!myJudgment) {
        logger.warn(
          { disputeId: Number(disputeId), requestId: Number(requestId) },
          'Cannot determine correct result — abstaining from vote to avoid uninformed influence',
        );
        this.state = AgentState.Active;
        return;
      }
    }

    const support = myJudgment.resultHash === originalResultHash;

    try {
      const voteSig = await this.contractClient.signVote(disputeId, support);
      await this.contractClient.vote(disputeId, support, voteSig);
      logger.info({ disputeId: Number(disputeId), support }, 'Vote cast successfully');
    } catch (err: any) {
      if (err.message?.includes('already voted')) {
        logger.info({ disputeId: Number(disputeId) }, 'Already voted');
      } else {
        logger.error({ err, disputeId: Number(disputeId) }, 'Failed to cast vote');
      }
    }

    this.state = AgentState.Active;
  }

  private async checkQuorums(): Promise<void> {
    for (const [requestId, judgment] of this.activeJudgments) {
      try {
        // [Fix 2.4] Check if the request's deadline has passed on-chain.
        // If quorum was never reached and the deadline expired, clean up memory
        // to prevent unbounded growth of activeJudgments/messageHandler maps.
        try {
          const onChainRequest = await this.contractClient.getRequest(BigInt(requestId));
          const status = Number(onChainRequest.status ?? (onChainRequest as any)[10]);
          const deadline = Number(onChainRequest.deadline ?? (onChainRequest as any)[7]);
          const now = Math.floor(Date.now() / 1000);

          // Clean up if: deadline passed, or request is no longer Pending (submitted/finalized by others)
          if (now > deadline || status !== 0) {
            this.activeJudgments.delete(requestId);
            this.messageHandler.clearRequest(requestId);
            const reason = now > deadline ? 'deadline expired' : `status changed to ${status}`;
            logger.info({ requestId, reason }, 'Cleaned up stale request from memory');
            continue;
          }
        } catch (err) {
          logger.debug({ err, requestId }, 'Could not check on-chain status for cleanup');
        }

        // [Fix 2.5] Stagger submission by agentId to reduce gas competition.
        // Each agent delays by (agentId % quorum) * 2 seconds before attempting submission,
        // so agents don't all race to submit in the same block.
        const staggerDelayMs = (this.config.agentId % Math.max(judgment.quorum, 1)) * 2000;
        if (staggerDelayMs > 0 && !this.submissionStaggerApplied.has(requestId)) {
          const collected = this.messageHandler.getJudgmentsForRequest(requestId);
          const matching = collected.get(judgment.resultHash) || [];
          const totalMatching = matching.length + 1;

          // Only apply stagger delay once when quorum is first reached
          if (totalMatching >= judgment.quorum) {
            this.submissionStaggerApplied.add(requestId);
            logger.info(
              { requestId, staggerDelayMs, agentId: this.config.agentId },
              'Quorum reached — applying stagger delay before submission',
            );
            await new Promise((resolve) => setTimeout(resolve, staggerDelayMs));
          }
        }

        const result = await this.judgmentEngine.trySubmitResult(
          BigInt(requestId),
          judgment.quorum,
          judgment.resultHash,
          judgment.resultBytes,
          judgment.signature,
        );

        if (result === true || result === JudgmentEngine.TERMINAL_FAILURE) {
          // Clean up on success or terminal failure (deadline passed, already submitted, format error, etc.)
          this.activeJudgments.delete(requestId);
          this.messageHandler.clearRequest(requestId);
          this.submissionStaggerApplied.delete(requestId);
          if (result === JudgmentEngine.TERMINAL_FAILURE) {
            logger.info({ requestId }, 'Request removed from active judgments (terminal failure)');
          }
        }
      } catch (err) {
        logger.error({ err, requestId }, 'Error checking quorum');
      }
    }
  }

  /**
   * Parse queryURI into a QueryDocument.
   *
   * @param queryURI       — The raw queryURI from the on-chain request (JSON string, IPFS URI, or plain text)
   * @param onChainFormat  — The on-chain ResponseFormat enum value (0 = YesNo, 1 = UpDown).
   *                         Used as fallback when queryURI is plain text.
   */
  private async fetchQueryDocument(queryURI: string, onChainFormat?: number): Promise<QueryDocument | null> {
    try {
      // Map on-chain enum to string type
      const formatFromChain: ResponseFormatType | undefined =
        onChainFormat === 0 ? 'YES_NO' : onChainFormat === 1 ? 'UP_DOWN' : undefined;

      // Handle IPFS URIs — convert to HTTP gateway
      let url = queryURI;
      if (url.startsWith('ipfs://')) {
        url = `https://ipfs.io/ipfs/${url.slice(7)}`;
      }

      // For local testing, support direct JSON
      if (url.startsWith('{')) {
        const parsed = JSON.parse(url);

        // Check if this is an Upbit candle preset payload
        if (parsed.preset === 'upbit-candle') {
          logger.info(
            { market: parsed.market, unit: parsed.unit, targetTime: parsed.targetTime, targetPrice: parsed.targetPrice },
            'Detected Upbit candle preset in queryURI',
          );
          return {
            version: '1.0',
            prompt: parsed.instruction || queryURI,
            responseFormat: 'UP_DOWN',
            preset: parsed,
            model: {
              name: this.config.ai.model,
              temperature: 0,
              seed: 42,
            },
          };
        }

        // Structured query with responseFormat (from JSON or fallback to on-chain)
        const resolvedFormat = (parsed.responseFormat as ResponseFormatType) || formatFromChain;
        if (!resolvedFormat) {
          logger.error({ queryURI }, 'queryURI missing required responseFormat field');
          return null;
        }

        return {
          version: parsed.version || '1.0',
          prompt: parsed.prompt || queryURI,
          responseFormat: resolvedFormat,
          model: {
            name: this.config.ai.model,
            temperature: 0,
            seed: 42,
          },
        };
      }

      // Plain text query — use on-chain responseFormat if available
      if (formatFromChain) {
        logger.info({ queryURI: queryURI.slice(0, 100), responseFormat: formatFromChain }, 'Plain text queryURI — using on-chain responseFormat');
        return {
          version: '1.0',
          prompt: queryURI,
          responseFormat: formatFromChain,
          model: {
            name: this.config.ai.model,
            temperature: 0,
            seed: 42,
          },
        };
      }

      logger.error({ queryURI }, 'Plain text queryURI not supported — no responseFormat available');
      return null;
    } catch (err) {
      logger.error({ err, queryURI }, 'Failed to fetch query document');
      return null;
    }
  }

  async stop(): Promise<void> {
    logger.info({ agentId: this.config.agentId }, 'Stopping agent...');

    if (this.quorumCheckTimer) {
      clearInterval(this.quorumCheckTimer);
      this.quorumCheckTimer = null;
    }

    this.heartbeatManager.stop();
    this.eventListener.stop();
    await this.p2pNode.stop();

    this.state = AgentState.Stopped;
    logger.info({ agentId: this.config.agentId }, 'Agent stopped');
  }

  getState(): AgentState {
    return this.state;
  }

  getAgentId(): number {
    return this.config.agentId;
  }

  getAddress(): `0x${string}` {
    return this.contractClient.account.address;
  }
}
