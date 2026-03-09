import {
  createPublicClient,
  createWalletClient,
  http,
  keccak256,
  toHex,
  parseEther,
  type Chain,
} from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { foundry } from 'viem/chains';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const OracleRequestManagerABI = require('../agent/src/chain/abi/OracleRequestManager.json');
const MockTONABI = require('../agent/src/chain/abi/MockTON.json');

const RPC_URL = 'http://127.0.0.1:8545';
const ORACLE_REQUEST_MANAGER = '0xDc64a140Aa3E981100a9becA4E685f962f0cF6C9';
const MOCK_TON = '0x5FbDB2315678afecb367f032d93F642f64180aa3';

async function main() {
  const chain: Chain = {
    ...foundry,
    id: 31337,
    rpcUrls: { default: { http: [RPC_URL] } },
  };

  const account = privateKeyToAccount('0x2a871d0798f97d79848a013d4936a73bf4cc922c825d33c1cf7073dff6d409c6');
  const publicClient = createPublicClient({ chain, transport: http(RPC_URL) });
  const walletClient = createWalletClient({ account, chain, transport: http(RPC_URL) });

  const currentPrice = '100,025,000';
  const prompt = `업비트(Upbit) 거래소의 비트코인(BTC/KRW) 가격을 확인하세요. 현재 가격은 ${currentPrice}원입니다. 10분 뒤의 가격이 현재 가격(${currentPrice}원)보다 높은지 판단하여 YES 또는 NO로 대답하세요. 반드시 한 단어로만 응답하세요.`;
  
  const queryURI = prompt;
  const queryHash = keccak256(toHex(prompt));

  const now = BigInt(Math.floor(Date.now() / 1000));
  const startTime = now + 600n; // 10 minutes later
  const deadline = startTime + 300n; // 5 minutes window after start
  const quorumRequired = 4n;
  const disputeWindow = 60n;
  const responseFormat = 0; // YesNo

  console.log('=== Creating Bitcoin Price Comparison Request ===');
  console.log(`  Current Price: ${currentPrice} KRW`);
  console.log(`  Quorum: ${quorumRequired}`);
  console.log('');

  // 1. Mint & Approve TON
  console.log('  1. Minting & Approving 1000 TON...');
  const mintHash = await walletClient.writeContract({
    address: MOCK_TON,
    abi: MockTONABI,
    functionName: 'mint',
    args: [account.address, parseEther('1000')],
  });
  await publicClient.waitForTransactionReceipt({ hash: mintHash });

  const approveHash = await walletClient.writeContract({
    address: MOCK_TON,
    abi: MockTONABI,
    functionName: 'approve',
    args: [ORACLE_REQUEST_MANAGER, parseEther('1000')],
  });
  await publicClient.waitForTransactionReceipt({ hash: approveHash });

  // 2. Create Request
  console.log('  2. Sending createRequest...');
  const hash = await walletClient.writeContract({
    address: ORACLE_REQUEST_MANAGER,
    abi: OracleRequestManagerABI,
    functionName: 'createRequest',
    args: [queryURI, queryHash, responseFormat, quorumRequired, startTime, deadline, disputeWindow, 0n], // interval=0
  } as any);

  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  console.log(`  ✅ Oracle Request created!`);
  console.log(`  TX Hash: ${hash}`);
  console.log(`  Block: ${receipt.blockNumber}`);
}

main().catch(console.error);
