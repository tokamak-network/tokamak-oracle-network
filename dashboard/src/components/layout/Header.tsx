'use client';

import { useAccount, useConnect, useDisconnect, useBalance } from 'wagmi';
import { injected } from 'wagmi/connectors';
import { Wallet, LogOut, Copy, Check } from 'lucide-react';
import { shortenAddress } from '@/lib/utils';
import { useState } from 'react';

export function Header() {
  const { address, isConnected } = useAccount();
  const { connect, connectors } = useConnect();
  const { disconnect } = useDisconnect();
  const { data: balance } = useBalance({ address });
  const [copied, setCopied] = useState(false);

  const handleConnect = () => {
    const connector = connectors.find((c) => c.id === 'injected') || connectors[0];
    if (connector) {
      connect({ connector });
    }
  };

  const handleCopy = () => {
    if (address) {
      navigator.clipboard.writeText(address);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <header className="sticky top-0 z-40 flex items-center justify-end h-16 px-6 border-b border-slate-800/50 bg-[#07070d]/80 backdrop-blur-xl">
      {isConnected && address ? (
        <div className="flex items-center gap-3">
          {/* Balance */}
          {balance && (
            <span className="text-xs text-slate-400 tabular-nums">
              {Number(balance.formatted).toFixed(2)} {balance.symbol}
            </span>
          )}

          {/* Address pill */}
          <button
            onClick={handleCopy}
            className="group flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-800/40 border border-slate-700/40 hover:border-brand/40 hover:bg-slate-800/60 transition-all duration-200"
          >
            <div className="w-2 h-2 rounded-full bg-emerald-500 pulse-dot" />
            <span className="text-xs font-mono text-slate-300 group-hover:text-slate-100 transition-colors">
              {shortenAddress(address)}
            </span>
            {copied ? (
              <Check className="w-3 h-3 text-emerald-400" />
            ) : (
              <Copy className="w-3 h-3 text-slate-500 group-hover:text-slate-400 transition-colors" />
            )}
          </button>

          {/* Disconnect */}
          <button
            onClick={() => disconnect()}
            className="p-2 text-slate-500 hover:text-slate-300 hover:bg-slate-800/60 rounded-lg transition-all duration-200"
            title="Disconnect"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <button
          onClick={handleConnect}
          className="btn-primary flex items-center gap-2"
        >
          <Wallet className="w-4 h-4" />
          Connect Wallet
        </button>
      )}
    </header>
  );
}
