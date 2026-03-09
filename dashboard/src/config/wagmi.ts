import { http, createConfig } from 'wagmi';
import { injected } from 'wagmi/connectors';
import { type Chain, mainnet, sepolia } from 'viem/chains';

const RPC_URL = process.env.NEXT_PUBLIC_RPC_URL || 'http://127.0.0.1:8545';
const CHAIN_ID = Number(process.env.NEXT_PUBLIC_CHAIN_ID || '31337');

export const anvilLocal: Chain = {
  id: CHAIN_ID,
  name: 'Anvil Local',
  nativeCurrency: { decimals: 18, name: 'Ether', symbol: 'ETH' },
  rpcUrls: {
    default: { http: [RPC_URL] },
  },
};

export const wagmiConfig = createConfig({
  chains: [anvilLocal, mainnet, sepolia],
  connectors: [injected()],
  transports: {
    [anvilLocal.id]: http(RPC_URL),
    [mainnet.id]: http(),
    [sepolia.id]: http(),
  },
  ssr: true,
});
