import { toHex, encodeAbiParameters, parseAbiParameters } from 'viem';
import type { IInferenceProvider } from '../ai/IInferenceProvider.js';
import { UpbitDataProvider } from '../ai/UpbitDataProvider.js';
import { normalizeResponse } from '../ai/ResponseNormalizer.js';
import type { QueryDocument } from '../types/oracle.js';
import type { ContractClient } from '../chain/ContractClient.js';
import type { P2PNode } from '../p2p/Node.js';
import type { MessageHandler } from '../p2p/MessageHandler.js';
import { TOPICS } from '../p2p/Topics.js';
import type { JudgmentMessage } from '../types/messages.js';
import pino from 'pino';

const logger = pino({ name: 'JudgmentEngine' });

export class JudgmentEngine {
  private inferenceProvider: IInferenceProvider;
  private upbitDataProvider: UpbitDataProvider;
  private contractClient: ContractClient;
  private p2pNode: P2PNode;
  private messageHandler: MessageHandler;
  private agentId: number;

  constructor(
    inferenceProvider: IInferenceProvider,
    contractClient: ContractClient,
    p2pNode: P2PNode,
    messageHandler: MessageHandler,
    agentId: number,
  ) {
    this.inferenceProvider = inferenceProvider;
    this.upbitDataProvider = new UpbitDataProvider();
    this.contractClient = contractClient;
    this.p2pNode = p2pNode;
    this.messageHandler = messageHandler;
    this.agentId = agentId;
  }

  /// Execute judgment for a request
  async executeJudgment(requestId: bigint, queryDocument: QueryDocument, startTime?: number): Promise<{
    result: string;
    resultBytes: `0x${string}`;
    resultHash: `0x${string}`;
    signature: `0x${string}`;
  }> {
    logger.info({ requestId: Number(requestId), prompt: queryDocument.prompt.slice(0, 100), hasPreset: !!queryDocument.preset }, 'Starting judgment');

    // 1. Run inference or fetch preset data
    let result: string;

    if (queryDocument.preset && queryDocument.preset.preset === 'upbit-candle') {
      // Upbit candle preset — fetch deterministic data from API, compare close price vs targetPrice
      const preset = { ...queryDocument.preset };

      // Override targetTime with startTime from event if provided (essential for periodical oracles)
      if (startTime) {
        preset.targetTime = new Date(startTime * 1000).toISOString();
      }

      logger.info(
        { requestId: Number(requestId), market: preset.market, unit: preset.unit, targetTime: preset.targetTime, targetPrice: preset.targetPrice, usePrevious: preset.usePreviousCloseAsTarget },
        'Executing Upbit candle preset',
      );
      const { current, previous } = await this.upbitDataProvider.fetchCandle(preset);
      
      const closePrice: number = current.trade_price;
      let targetPrice: number;

      if (preset.usePreviousCloseAsTarget) {
        if (!previous) {
          logger.error({ requestId: Number(requestId) }, 'Previous candle data missing for dynamic target');
          throw new Error('Previous candle data missing');
        }
        targetPrice = previous.trade_price;
        logger.info({ requestId: Number(requestId), targetPrice }, 'Using previous candle close as dynamic target price');
      } else {
        targetPrice = preset.targetPrice;
      }

      // Deterministic comparison: close price >= targetPrice → UP, otherwise → DOWN
      result = closePrice >= targetPrice ? 'UP' : 'DOWN';
      logger.info(
        { requestId: Number(requestId), closePrice, targetPrice, result },
        'Upbit candle price comparison complete',
      );
    } else {
      // Standard AI inference
      const rawResult = await this.inferenceProvider.infer(queryDocument);
      logger.info({ requestId: Number(requestId), rawResult, responseFormat: queryDocument.responseFormat }, 'AI inference complete');

      if (!queryDocument.responseFormat) {
        logger.error({ requestId: Number(requestId) }, 'No responseFormat specified — cannot normalise');
        throw new Error('responseFormat is required');
      }

      // Normalise response to expected format (with retry on mismatch)
      result = await normalizeResponse(
        rawResult,
        queryDocument.responseFormat,
        queryDocument.prompt,
        this.inferenceProvider,
        queryDocument,
      );
      logger.info({ requestId: Number(requestId), rawResult, normalised: result }, 'Response normalised');
    }

    // 2. Encode result
    const resultBytes = encodeAbiParameters(parseAbiParameters('string'), [result]) as `0x${string}`;

    // 3. Compute result hash
    const resultHash = this.contractClient.computeResultHash(requestId, resultBytes);

    // 4. Sign judgment
    const signature = await this.contractClient.signJudgment(requestId, resultHash);

    // 5. Broadcast via P2P
    const message: JudgmentMessage = {
      type: 'judgment',
      requestId: Number(requestId),
      agentId: this.agentId,
      resultHash,
      result: Buffer.from(result).toString('base64'),
      signature,
      timestamp: Math.floor(Date.now() / 1000),
    };

    await this.p2pNode.publish(TOPICS.JUDGMENTS, message);
    logger.info({ requestId: Number(requestId), resultHash: resultHash.slice(0, 10) }, 'Judgment broadcasted');

    return { result, resultBytes, resultHash, signature };
  }

  /** Sentinel return value: the request is terminally failed and must be removed from activeJudgments. */
  static readonly TERMINAL_FAILURE = 'terminal' as const;

  /// Try to submit result on-chain if quorum is reached.
  /// Returns true on success, 'terminal' if the request should be abandoned, false otherwise.
  async trySubmitResult(
    requestId: bigint,
    quorumRequired: number,
    ownResultHash: `0x${string}`,
    ownResultBytes: `0x${string}`,
    ownSignature: `0x${string}`,
  ): Promise<boolean | typeof JudgmentEngine.TERMINAL_FAILURE> {
    const collected = this.messageHandler.getJudgmentsForRequest(Number(requestId));
    const matching = collected.get(ownResultHash) || [];

    // Total = matching from P2P + own judgment
    const totalMatching = matching.length + 1;

    if (totalMatching < quorumRequired) {
      logger.debug(
        { requestId: Number(requestId), collected: totalMatching, required: quorumRequired },
        'Quorum not yet reached',
      );
      return false;
    }

    logger.info(
      { requestId: Number(requestId), collected: totalMatching, required: quorumRequired },
      'Quorum reached! Submitting on-chain',
    );

    // Build judgments array
    const judgments: { requestId: bigint; agentId: bigint; resultHash: `0x${string}`; signature: `0x${string}` }[] = [];

    // Add own judgment
    judgments.push({
      requestId,
      agentId: BigInt(this.agentId),
      resultHash: ownResultHash,
      signature: ownSignature,
    });

    // Add collected judgments
    for (const j of matching) {
      if (judgments.length >= quorumRequired) break;
      judgments.push({
        requestId,
        agentId: BigInt(j.agentId),
        resultHash: j.resultHash as `0x${string}`,
        signature: j.signature as `0x${string}`,
      });
    }

    try {
      await this.contractClient.submitResult(requestId, ownResultHash, ownResultBytes, judgments);
      logger.info({ requestId: Number(requestId) }, 'Result submitted on-chain successfully');
      return true;
    } catch (err: any) {
      const msg: string = err.message || '';

      // Terminal errors — request can never be submitted, stop retrying
      if (msg.includes('not pending') || msg.includes('already submitted')) {
        logger.info({ requestId: Number(requestId) }, 'Result already submitted by another agent');
        return JudgmentEngine.TERMINAL_FAILURE;
      }
      if (msg.includes('deadline passed')) {
        logger.warn({ requestId: Number(requestId) }, 'Deadline passed — abandoning request');
        return JudgmentEngine.TERMINAL_FAILURE;
      }
      if (msg.includes('result must be')) {
        logger.error({ requestId: Number(requestId) }, 'Result format rejected by contract — abandoning request');
        return JudgmentEngine.TERMINAL_FAILURE;
      }

      // Transient error — may retry
      logger.error({ err, requestId: Number(requestId) }, 'Failed to submit result on-chain (will retry)');
      return false;
    }
  }
}
