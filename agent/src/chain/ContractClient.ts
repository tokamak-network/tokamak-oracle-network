import {
  createPublicClient,
  createWalletClient,
  http,
  type PublicClient,
  type WalletClient,
  type Chain,
  encodePacked,
  keccak256,
  encodeAbiParameters,
  parseAbiParameters,
} from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { foundry } from 'viem/chains';
import type { AgentConfig } from '../types/agent.js';
import {
  IdentityRegistryABI,
  StakingManagerABI,
  OracleRequestManagerABI,
  DisputeResolutionABI,
  MockTONABI,
} from './abis.js';

export class ContractClient {
  public readonly publicClient: PublicClient;
  public readonly walletClient: WalletClient;
  public readonly account: ReturnType<typeof privateKeyToAccount>;
  private config: AgentConfig;

  constructor(config: AgentConfig) {
    this.config = config;
    this.account = privateKeyToAccount(config.privateKey);

    const chain: Chain = {
      ...foundry,
      id: config.chainId,
      rpcUrls: {
        default: { http: [config.rpcUrl] },
      },
    };

    this.publicClient = createPublicClient({
      chain,
      transport: http(config.rpcUrl),
    });

    this.walletClient = createWalletClient({
      account: this.account,
      chain,
      transport: http(config.rpcUrl),
    });
  }

  private async write(address: `0x${string}`, abi: any, functionName: string, args: any[]): Promise<`0x${string}`> {
    const hash = await this.walletClient.writeContract({
      address,
      abi,
      functionName,
      args,
    } as any);
    await this.publicClient.waitForTransactionReceipt({ hash });
    return hash;
  }

  // --- Identity Registry ---

  async registerAgent(agentURI: string): Promise<bigint> {
    const hash = await this.walletClient.writeContract({
      address: this.config.contracts.identityRegistry,
      abi: IdentityRegistryABI,
      functionName: 'register',
      args: [agentURI],
    } as any);
    const receipt = await this.publicClient.waitForTransactionReceipt({ hash });
    const agentId = BigInt(receipt.logs[0]?.topics?.[3] || '0');
    return agentId;
  }

  async getAgentIdByAddress(address: `0x${string}`): Promise<bigint> {
    return (await this.publicClient.readContract({
      address: this.config.contracts.identityRegistry,
      abi: IdentityRegistryABI,
      functionName: 'getAgentIdByAddress',
      args: [address],
    })) as bigint;
  }

  async getAgentWallet(agentId: bigint): Promise<`0x${string}`> {
    return (await this.publicClient.readContract({
      address: this.config.contracts.identityRegistry,
      abi: IdentityRegistryABI,
      functionName: 'getAgentWallet',
      args: [agentId],
    })) as `0x${string}`;
  }

  // --- Staking ---

  async approveTokens(amount: bigint): Promise<void> {
    await this.write(this.config.contracts.tonToken, MockTONABI, 'approve', [
      this.config.contracts.stakingManager,
      amount,
    ]);
  }

  async stake(agentId: bigint, amount: bigint): Promise<void> {
    await this.write(this.config.contracts.stakingManager, StakingManagerABI, 'stake', [agentId, amount]);
  }

  async isActive(agentId: bigint): Promise<boolean> {
    return (await this.publicClient.readContract({
      address: this.config.contracts.stakingManager,
      abi: StakingManagerABI,
      functionName: 'isActive',
      args: [agentId],
    })) as boolean;
  }

  async getActiveAgentCount(): Promise<bigint> {
    return (await this.publicClient.readContract({
      address: this.config.contracts.stakingManager,
      abi: StakingManagerABI,
      functionName: 'activeAgentCount',
    })) as bigint;
  }

  // --- Oracle Requests ---

  async getRequest(requestId: bigint): Promise<any> {
    return await this.publicClient.readContract({
      address: this.config.contracts.oracleRequestManager,
      abi: OracleRequestManagerABI,
      functionName: 'getRequest',
      args: [requestId],
    });
  }

  async submitResult(
    requestId: bigint,
    resultHash: `0x${string}`,
    result: `0x${string}`,
    judgments: { requestId: bigint; agentId: bigint; resultHash: `0x${string}`; signature: `0x${string}` }[],
  ): Promise<void> {
    await this.write(this.config.contracts.oracleRequestManager, OracleRequestManagerABI, 'submitResult', [
      requestId,
      resultHash,
      result,
      judgments,
    ]);
  }

  async finalizeResult(requestId: bigint): Promise<void> {
    await this.write(this.config.contracts.oracleRequestManager, OracleRequestManagerABI, 'finalizeResult', [
      requestId,
    ]);
  }

  // --- Dispute ---

  async submitDissent(
    requestId: bigint,
    challengerResultHash: `0x${string}`,
    challengerResult: `0x${string}`,
    signature: `0x${string}`,
  ): Promise<void> {
    await this.write(this.config.contracts.disputeResolution, DisputeResolutionABI, 'submitDissent', [
      requestId,
      challengerResultHash,
      challengerResult,
      signature,
    ]);
  }

  async vote(disputeId: bigint, support: boolean, signature: `0x${string}`): Promise<void> {
    await this.write(this.config.contracts.disputeResolution, DisputeResolutionABI, 'vote', [
      disputeId,
      support,
      signature,
    ]);
  }

  // --- Signing helpers ---

  async signJudgment(requestId: bigint, resultHash: `0x${string}`): Promise<`0x${string}`> {
    const message = keccak256(encodePacked(['uint256', 'bytes32'], [requestId, resultHash]));
    return await this.account.signMessage({ message: { raw: message as `0x${string}` } });
  }

  async signVote(disputeId: bigint, support: boolean): Promise<`0x${string}`> {
    const message = keccak256(encodePacked(['uint256', 'bool'], [disputeId, support]));
    return await this.account.signMessage({ message: { raw: message as `0x${string}` } });
  }

  async signDissent(requestId: bigint, challengerResultHash: `0x${string}`): Promise<`0x${string}`> {
    const message = keccak256(
      encodePacked(['string', 'uint256', 'bytes32'], ['dissent', requestId, challengerResultHash]),
    );
    return await this.account.signMessage({ message: { raw: message as `0x${string}` } });
  }

  computeResultHash(requestId: bigint, result: `0x${string}`): `0x${string}` {
    return keccak256(encodeAbiParameters(parseAbiParameters('uint256, bytes'), [requestId, result]));
  }

  async getRequestCount(): Promise<bigint> {
    return (await this.publicClient.readContract({
      address: this.config.contracts.oracleRequestManager,
      abi: OracleRequestManagerABI,
      functionName: 'requestCount',
    })) as bigint;
  }

  async getBlockNumber(): Promise<bigint> {
    return await this.publicClient.getBlockNumber();
  }
}
