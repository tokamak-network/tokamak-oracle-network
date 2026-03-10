'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Bot,
  FileText,
  Coins,
  PlusCircle,
  Droplets,
  Hexagon,
  Swords,
} from 'lucide-react';
import { cn } from '@/lib/utils';

import { useChainId, useAccount } from 'wagmi';

const navigation = [
  { name: 'Overview', href: '/overview', icon: LayoutDashboard },
  { name: 'Agents', href: '/agents', icon: Bot },
  { name: 'Requests', href: '/requests', icon: FileText },
  { name: 'Battle', href: '/battle', icon: Swords },
  { name: 'Staking', href: '/staking', icon: Coins },
  { name: 'Create Request', href: '/create', icon: PlusCircle },
  { name: 'Faucet', href: '/faucet', icon: Droplets },
];

export function Sidebar() {
  const pathname = usePathname();
  const chainId = useChainId();
  const { chain } = useAccount();

  return (
    <aside className="fixed inset-y-0 left-0 z-50 w-64 flex flex-col bg-[#0a0a14] border-r border-slate-800/50">
      {/* Logo */}
      <div className="flex items-center gap-3 px-6 py-5 border-b border-slate-800/50">
        <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-gradient-brand">
          <Hexagon className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="text-sm font-bold text-slate-100 tracking-tight">Tokamak Oracle</h1>
          <p className="text-[10px] text-slate-500 font-medium tracking-wider uppercase">Network Dashboard</p>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1">
        {navigation.map((item) => {
          const isActive = pathname.startsWith(item.href);
          return (
            <Link
              key={item.name}
              href={item.href}
              className={cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-300',
                isActive
                  ? 'bg-brand/10 text-brand-light border border-brand/20 shadow-sm shadow-brand/10'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/40 border border-transparent',
              )}
            >
              <item.icon className={cn('w-4 h-4', isActive ? 'text-brand' : 'group-hover:text-slate-200')} />
              {item.name}
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="px-4 py-4 border-t border-slate-800/50">
        <div className="flex items-center gap-2 text-[11px] text-slate-600">
          <div className={cn(
            "w-1.5 h-1.5 rounded-full pulse-dot",
            chain?.id === chainId ? "bg-emerald-500" : "bg-rose-500"
          )} />
          {chain?.name || 'Local Anvil'} · Chain {chainId}
        </div>
      </div>
    </aside>
  );
}
