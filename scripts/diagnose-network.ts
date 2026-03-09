import { createPublicClient, http, parseAbi } from 'viem';
import { foundry } from 'viem/chains';

const STAKING_MANAGER = '0x0165878A594ca255338adfa4d48449f69242Eb8F'; // 로컬 환경 주소 확인 필요

async function diagnose() {
  const client = createPublicClient({ chain: foundry, transport: http() });
  
  const abi = parseAbi([
    'function activeAgentCount() view returns (uint256)'
  ]);

  try {
    const count = await client.readContract({
      address: STAKING_MANAGER,
      abi,
      functionName: 'activeAgentCount'
    });
    console.log(`Current Active Agents: ${count}`);
  } catch (err) {
    console.error('Failed to read contract. Are addresses correct?');
  }
}

diagnose();
