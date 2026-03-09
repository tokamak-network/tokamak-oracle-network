'use client';

import {
  Droplets,
  Coins,
  Fuel,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Wallet,
  Info,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useFaucet } from '@/hooks/useFaucet';

type FaucetStatus = 'idle' | 'pending' | 'success' | 'error';

function TokenCard({
  symbol,
  name,
  icon: Icon,
  balance,
  amount,
  status,
  error,
  onRequest,
  color,
}: {
  symbol: string;
  name: string;
  icon: React.ElementType;
  balance: string;
  amount: string;
  status: FaucetStatus;
  error: string | null;
  onRequest: () => void;
  color: 'blue' | 'brand';
}) {
  const colorMap = {
    blue: {
      iconBg: 'bg-blue-500/10 border-blue-500/20',
      iconText: 'text-blue-400',
      badge: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
      btn: 'from-blue-600 to-cyan-500 shadow-blue-500/20',
      glow: 'group-hover:shadow-blue-500/10',
    },
    brand: {
      iconBg: 'bg-violet-500/10 border-violet-500/20',
      iconText: 'text-violet-400',
      badge: 'bg-violet-500/10 text-violet-400 border-violet-500/20',
      btn: 'from-violet-600 to-purple-500 shadow-violet-500/20',
      glow: 'group-hover:shadow-violet-500/10',
    },
  };
  const c = colorMap[color];

  return (
    <div
      className={cn(
        'group glass-card p-6 transition-all duration-300',
        'hover:border-slate-600/40 hover:shadow-lg',
        c.glow,
      )}
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div
            className={cn(
              'flex items-center justify-center w-11 h-11 rounded-xl border',
              c.iconBg,
            )}
          >
            <Icon className={cn('w-5 h-5', c.iconText)} />
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-100">{symbol}</h3>
            <p className="text-xs text-slate-500">{name}</p>
          </div>
        </div>
        <span
          className={cn(
            'inline-flex items-center px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-widest border',
            c.badge,
          )}
        >
          Testnet
        </span>
      </div>

      {/* Balance */}
      <div className="mb-6 p-4 rounded-lg bg-slate-900/60 border border-slate-800/50">
        <p className="text-[11px] font-medium text-slate-500 uppercase tracking-wider mb-1">
          Current Balance
        </p>
        <p className="text-2xl font-bold text-slate-100 tabular-nums tracking-tight">
          {balance}{' '}
          <span className="text-sm font-medium text-slate-400">{symbol}</span>
        </p>
      </div>

      {/* Request info */}
      <div className="flex items-center gap-2 mb-4 text-xs text-slate-400">
        <Info className="w-3.5 h-3.5 text-slate-500 shrink-0" />
        <span>
          Each request provides{' '}
          <strong className="text-slate-200">
            {amount} {symbol}
          </strong>
        </span>
      </div>

      {/* Button */}
      <button
        onClick={onRequest}
        disabled={status === 'pending'}
        className={cn(
          'w-full flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold rounded-xl text-white transition-all duration-200',
          'bg-gradient-to-r shadow-lg',
          c.btn,
          status === 'pending'
            ? 'opacity-70 cursor-not-allowed'
            : 'hover:opacity-90 active:scale-[0.98]',
        )}
      >
        {status === 'pending' ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            Processing…
          </>
        ) : status === 'success' ? (
          <>
            <CheckCircle2 className="w-4 h-4" />
            Received!
          </>
        ) : (
          <>
            <Droplets className="w-4 h-4" />
            Request {symbol}
          </>
        )}
      </button>

      {/* Status messages */}
      {status === 'success' && (
        <div className="mt-3 flex items-center gap-2 px-3 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <p className="text-xs text-emerald-300">
            {amount} {symbol} added to your wallet
          </p>
        </div>
      )}
      {status === 'error' && error && (
        <div className="mt-3 flex items-start gap-2 px-3 py-2 rounded-lg bg-rose-500/10 border border-rose-500/20">
          <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
          <p className="text-xs text-rose-300 break-all">{error}</p>
        </div>
      )}
    </div>
  );
}

export default function FaucetPage() {
  const {
    isConnected,
    ethFormatted,
    tonFormatted,
    ethFaucetAmount,
    tonFaucetAmount,
    requestEth,
    requestTon,
    ethStatus,
    tonStatus,
    ethError,
    tonError,
  } = useFaucet();

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div>
        <h1 className="page-title">Faucet</h1>
        <p className="page-subtitle">
          Request test tokens for the local Anvil development environment
        </p>
      </div>

      {/* Warning banner */}
      <div className="flex items-start gap-3 px-5 py-4 rounded-xl bg-amber-500/5 border border-amber-500/20">
        <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-medium text-amber-300">Local Testnet Only</p>
          <p className="text-xs text-slate-400 mt-1">
            This faucet only works on the local Anvil chain (Chain ID 31337).
            ETH is added via <code className="px-1 py-0.5 rounded bg-slate-800 text-amber-300 text-[11px]">anvil_setBalance</code> and
            $TOKAMAK is updated via <code className="px-1 py-0.5 rounded bg-slate-800 text-amber-300 text-[11px]">anvil_setStorageAt</code>.
          </p>
        </div>
      </div>

      {/* Not connected state */}
      {!isConnected ? (
        <div className="glass-card flex flex-col items-center justify-center py-16 px-6 text-center">
          <div className="flex items-center justify-center w-14 h-14 rounded-2xl bg-slate-800/60 border border-slate-700/40 mb-4">
            <Wallet className="w-7 h-7 text-slate-500" />
          </div>
          <h3 className="text-base font-semibold text-slate-200 mb-1">
            Wallet Not Connected
          </h3>
          <p className="text-sm text-slate-500 max-w-sm">
            Connect your wallet using the button in the header to request test tokens.
          </p>
        </div>
      ) : (
        /* Token cards */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <TokenCard
            symbol="ETH"
            name="Native Gas Token"
            icon={Fuel}
            balance={ethFormatted}
            amount={ethFaucetAmount}
            status={ethStatus}
            error={ethError}
            onRequest={requestEth}
            color="blue"
          />
          <TokenCard
            symbol="$TOKAMAK"
            name="Tokamak Network Token (Mock)"
            icon={Coins}
            balance={tonFormatted}
            amount={tonFaucetAmount}
            status={tonStatus}
            error={tonError}
            onRequest={requestTon}
            color="brand"
          />
        </div>
      )}

      {/* How it works */}
      <div className="glass-card p-5">
        <h3 className="text-sm font-semibold text-slate-200 mb-4">How It Works</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="flex items-start gap-3">
            <div className="flex items-center justify-center w-6 h-6 rounded-md bg-blue-500/10 border border-blue-500/20 shrink-0 mt-0.5">
              <span className="text-[10px] font-bold text-blue-400">1</span>
            </div>
            <div>
              <p className="font-medium text-slate-300 mb-0.5">ETH — anvil_setBalance</p>
              <p className="text-slate-500 leading-relaxed">
                Directly sets your wallet balance on the local Anvil chain.
                No transaction needed — it&apos;s an Anvil-specific RPC method.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <div className="flex items-center justify-center w-6 h-6 rounded-md bg-violet-500/10 border border-violet-500/20 shrink-0 mt-0.5">
              <span className="text-[10px] font-bold text-violet-400">2</span>
            </div>
            <div>
              <p className="font-medium text-slate-300 mb-0.5">$TOKAMAK — anvil_setStorageAt</p>
              <p className="text-slate-500 leading-relaxed">
                Directly manipulates the contract storage to update your balance.
                No transaction needed — it&apos;s an Anvil-specific RPC method.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
