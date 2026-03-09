/**
 * Setup script: Register 5 agents on local Anvil and stake tokens
 *
 * Usage: npx tsx scripts/setup-agents.ts
 *
 * Prerequisites:
 *   1. Anvil running: anvil --block-time 2
 *   2. Contracts deployed: ./scripts/deploy-local.sh
 *   3. Set contract addresses in environment or edit CONTRACT_ADDRESSES below
 */

import {
  createPublicClient,
  createWalletClient,
  http,
  parseEther,
  type Chain,
} from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { foundry } from 'viem/chains';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);

// Load ABIs
const IdentityRegistryABI = require('../agent/src/chain/abi/IdentityRegistry.json');
const StakingManagerABI = require('../agent/src/chain/abi/StakingManager.json');
const MockTONABI = require('../agent/src/chain/abi/MockTON.json');
const OracleRequestManagerABI = require('../agent/src/chain/abi/OracleRequestManager.json');

// Anvil default private keys
const PRIVATE_KEYS: `0x${string}`[] = [
  '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80', // deployer + agent 0
  '0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d', // agent 1
  '0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a', // agent 2
  '0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6', // agent 3
  '0x47e179ec197488593b187f80a00eb0da91f1b9d0b13f8733639f19c30a34926a', // agent 4
];

// Contract addresses — these need to be updated after deployment
// You can get them from the deploy script output
const RPC_URL = process.env.RPC_URL || 'http://127.0.0.1:8545';

async function getContractAddresses(): Promise<{
  mockTON: `0x${string}`;
  identityRegistry: `0x${string}`;
  stakingManager: `0x${string}`;
  oracleRequestManager: `0x${string}`;
  disputeResolution: `0x${string}`;
  livenessMonitor: `0x${string}`;
  rewardPool: `0x${string}`;
}> {
  // Read from environment or use defaults
  // After deployment, these are logged in order
  if (process.env.MOCK_TON) {
    return {
      mockTON: process.env.MOCK_TON as `0x${string}`,
      identityRegistry: process.env.IDENTITY_REGISTRY as `0x${string}`,
      stakingManager: process.env.STAKING_MANAGER as `0x${string}`,
      oracleRequestManager: process.env.ORACLE_REQUEST_MANAGER as `0x${string}`,
      disputeResolution: process.env.DISPUTE_RESOLUTION as `0x${string}`,
      livenessMonitor: process.env.LIVENESS_MONITOR as `0x${string}`,
      rewardPool: process.env.REWARD_POOL as `0x${string}`,
    };
  }

  console.log('⚠️  Contract addresses not set in environment.');
  console.log('   Please deploy first: bash scripts/deploy-local.sh');
  console.log('   Then set the addresses:');
  console.log('   export MOCK_TON=0x...');
  console.log('   export IDENTITY_REGISTRY=0x...');
  console.log('   export STAKING_MANAGER=0x...');
  console.log('   export ORACLE_REQUEST_MANAGER=0x...');
  console.log('   export DISPUTE_RESOLUTION=0x...');
  console.log('   export LIVENESS_MONITOR=0x...');
  console.log('   export REWARD_POOL=0x...');
  process.exit(1);
}

async function main() {
  const addresses = await getContractAddresses();

  console.log('=== Setting up 5 agents on local Anvil ===\n');
  console.log('Contract addresses:');
  console.log(`  MockTON:              ${addresses.mockTON}`);
  console.log(`  IdentityRegistry:     ${addresses.identityRegistry}`);
  console.log(`  StakingManager:       ${addresses.stakingManager}`);
  console.log(`  OracleRequestManager: ${addresses.oracleRequestManager}`);
  console.log('');

  const chain: Chain = {
    ...foundry,
    id: 31337,
    rpcUrls: { default: { http: [RPC_URL] } },
  };

  const publicClient = createPublicClient({ chain, transport: http(RPC_URL) });

  const STAKE_AMOUNT = parseEther('1000'); // 1,000 TON

  for (let i = 0; i < 5; i++) {
    const account = privateKeyToAccount(PRIVATE_KEYS[i]);
    const walletClient = createWalletClient({
      account,
      chain,
      transport: http(RPC_URL),
    });

    console.log(`--- Agent ${i} (${account.address}) ---`);

    // 1. Register agent
    const regHash = await walletClient.writeContract({
      address: addresses.identityRegistry,
      abi: IdentityRegistryABI,
      functionName: 'register',
      args: [`ipfs://tokamak-oracle-agent-${i}`],
    } as any);
    const regReceipt = await publicClient.waitForTransactionReceipt({ hash: regHash });
    const agentId = BigInt(regReceipt.logs[0]?.topics?.[3] || '0');
    console.log(`  ✅ Registered: agentId = ${agentId}`);

    // 2. Mint TON tokens
    const mintHash = await walletClient.writeContract({
      address: addresses.mockTON,
      abi: MockTONABI,
      functionName: 'mint',
      args: [account.address, STAKE_AMOUNT],
    } as any);
    await publicClient.waitForTransactionReceipt({ hash: mintHash });
    console.log(`  ✅ Minted: ${STAKE_AMOUNT / BigInt(1e18)} TON`);

    // 3. Approve staking manager
    const approveHash = await walletClient.writeContract({
      address: addresses.mockTON,
      abi: MockTONABI,
      functionName: 'approve',
      args: [addresses.stakingManager, STAKE_AMOUNT],
    } as any);
    await publicClient.waitForTransactionReceipt({ hash: approveHash });
    console.log(`  ✅ Approved staking`);

    // 4. Stake
    const stakeHash = await walletClient.writeContract({
      address: addresses.stakingManager,
      abi: StakingManagerABI,
      functionName: 'stake',
      args: [agentId, STAKE_AMOUNT],
    } as any);
    await publicClient.waitForTransactionReceipt({ hash: stakeHash });
    console.log(`  ✅ Staked: ${STAKE_AMOUNT / BigInt(1e18)} TON → Active ✅`);
    console.log('');
  }

  // Verify
  const activeCount = await publicClient.readContract({
    address: addresses.stakingManager,
    abi: StakingManagerABI,
    functionName: 'activeAgentCount',
  });
  console.log(`=== Setup complete: ${activeCount} active agents ===`);

  // Print environment variables for agent startup
  console.log('\n--- Environment variables for agents ---');
  console.log(`export MOCK_TON=${addresses.mockTON}`);
  console.log(`export IDENTITY_REGISTRY=${addresses.identityRegistry}`);
  console.log(`export STAKING_MANAGER=${addresses.stakingManager}`);
  console.log(`export ORACLE_REQUEST_MANAGER=${addresses.oracleRequestManager}`);
  console.log(`export DISPUTE_RESOLUTION=${addresses.disputeResolution}`);
  console.log(`export LIVENESS_MONITOR=${addresses.livenessMonitor}`);
  console.log(`export REWARD_POOL=${addresses.rewardPool}`);
}

main().catch(console.error);
