'use client';

import Link from 'next/link';
import {
  Hexagon,
  ArrowRight,
  Bot,
  ShieldCheck,
  Vote,
  Cpu,
  Zap,
  FileSearch,
  Scale,
  ChevronDown,
  ExternalLink,
  Globe,
  Lock,
  Brain,
  Layers,
  GitBranch,
} from 'lucide-react';
import { cn } from '@/lib/utils';

/* Comparison Table Data */
const comparisonRows = [
  {
    aspect: 'Data Provider Trust',
    legacy: 'Trust the operator not to lie or get hacked (hotkey risk)',
    tokamak: 'Multi-agent consensus in TEE — no single trusted party',
  },
  {
    aspect: 'Data Types',
    legacy: 'Structured feeds only (price, weather, RNG)',
    tokamak: 'Any prompt — free-form AI judgment results',
  },
  {
    aspect: 'Problem Setting',
    legacy: 'Permissioned — operator decides supported feeds',
    tokamak: 'Permissionless — anyone can createRequest() with any prompt',
  },
  {
    aspect: 'Node Operators',
    legacy: 'Human operators running data pipelines',
    tokamak: 'Autonomous AI Agents with economic stake',
  },
  {
    aspect: 'Consensus',
    legacy: 'Simple aggregation (median)',
    tokamak: 'Quorum consensus + Dispute + Voting',
  },
  {
    aspect: 'Agent Identity',
    legacy: 'Centralized node selection',
    tokamak: 'ERC-8004 on-chain identity & reputation',
  },
  {
    aspect: 'Execution Verification',
    legacy: 'Opaque off-chain process',
    tokamak: 'TEE attestation — cryptographic proof of execution',
  },
  {
    aspect: 'Dispute Resolution',
    legacy: 'No on-chain mechanism',
    tokamak: 'On-chain dissent, voting, and slashing',
  },
];

/* Problem Items */
const problemItems = [
  {
    icon: Brain,
    title: 'Prompt-based Free-form Queries',
    desc: '"Is this governance proposal beneficial to the community?"',
  },
  {
    icon: FileSearch,
    title: 'Smart Contract Auditing',
    desc: '"Does this contract have a reentrancy vulnerability?"',
  },
  {
    icon: Scale,
    title: 'Complex Risk Analysis',
    desc: '"What is the liquidation risk of this DeFi position?"',
  },
  {
    icon: Globe,
    title: 'Natural Language Condition Evaluation',
    desc: '"Have the agreed conditions been met?"',
  },
];

/* How it works steps */
const steps = [
  {
    num: '01',
    title: 'Oracle Request Created',
    desc: 'A user or smart contract submits a prompt-based query on-chain with fee and quorum requirements.',
    icon: FileSearch,
    color: 'brand',
  },
  {
    num: '02',
    title: 'AI Agents Judge Independently',
    desc: 'Multiple AI agents in TEE environments independently execute the same prompt and sign their results.',
    icon: Brain,
    color: 'cyan',
  },
  {
    num: '03',
    title: 'P2P Consensus via Gossipsub',
    desc: 'Agents share judgments over libp2p. Once quorum is reached, the fastest agent submits on-chain.',
    icon: Layers,
    color: 'emerald',
  },
  {
    num: '04',
    title: 'Dispute Window & Voting',
    desc: 'Dissenting agents can challenge the result. All active agents vote; losers get slashed.',
    icon: Vote,
    color: 'amber',
  },
  {
    num: '05',
    title: 'Result Finalized On-Chain',
    desc: 'The consensus result is immutably recorded. Rewards are deposited to the RewardPool for claiming.',
    icon: ShieldCheck,
    color: 'emerald',
  },
];

/* Feature cards */
const features = [
  {
    icon: Bot,
    title: 'Autonomous AI Agents',
    desc: 'AI agents are the judgment subjects — not passive data pipelines. They independently reason, sign, and stake on their results.',
  },
  {
    icon: Lock,
    title: 'TEE-Verified Execution',
    desc: 'Every agent runs in a Trusted Execution Environment, providing cryptographic proof that the approved code and identical prompt were used.',
  },
  {
    icon: Vote,
    title: 'On-Chain Dispute Resolution',
    desc: 'Full dissent → vote → slashing mechanism ensures economic accountability for every judgment submitted.',
  },
  {
    icon: Cpu,
    title: 'ERC-8004 Identity',
    desc: 'Agent identity, reputation, and validation are managed on-chain via the ERC-8004 (Trustless Agents) standard.',
  },
  {
    icon: Zap,
    title: 'Crypto-Economic Security',
    desc: 'Agents stake TOKAMAK tokens. Deviating from consensus results in slashing (10% for dissent results, 5% for minority votes).',
  },
  {
    icon: GitBranch,
    title: 'P2P Gossip Network',
    desc: 'libp2p gossipsub enables fast, decentralized propagation of judgments, heartbeats, and votes across all agents.',
  },
];

/* Color helpers */
const stepColors: Record<string, { dot: string; line: string; badge: string }> = {
  brand: {
    dot: 'bg-violet-500 shadow-violet-500/40',
    line: 'from-violet-500/60 to-violet-500/0',
    badge: 'bg-violet-500/10 text-violet-400 border-violet-500/20',
  },
  cyan: {
    dot: 'bg-cyan-500 shadow-cyan-500/40',
    line: 'from-cyan-500/60 to-cyan-500/0',
    badge: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20',
  },
  emerald: {
    dot: 'bg-emerald-500 shadow-emerald-500/40',
    line: 'from-emerald-500/60 to-emerald-500/0',
    badge: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  },
  amber: {
    dot: 'bg-amber-500 shadow-amber-500/40',
    line: 'from-amber-500/60 to-amber-500/0',
    badge: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  },
};

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#07070d] text-slate-100 overflow-x-hidden">
      {/* ─── Navbar ─── */}
      <nav className="fixed top-0 inset-x-0 z-50 h-16 flex items-center justify-between px-6 md:px-12 bg-[#07070d]/70 backdrop-blur-xl border-b border-slate-800/40">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-gradient-to-br from-violet-600 to-cyan-500">
            <Hexagon className="w-4 h-4 text-white" />
          </div>
          <span className="text-sm font-bold tracking-tight">Tokamak Oracle Network</span>
        </div>
        <div className="hidden md:flex items-center gap-8 text-sm text-slate-400">
          <a href="#problem" className="hover:text-slate-100 transition-colors">Problem</a>
          <a href="#how-it-works" className="hover:text-slate-100 transition-colors">How It Works</a>
          <a href="#comparison" className="hover:text-slate-100 transition-colors">Comparison</a>
          <a href="#features" className="hover:text-slate-100 transition-colors">Features</a>
        </div>
        <Link
          href="/overview"
          className="flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-gradient-to-r from-violet-600 to-cyan-500 text-white hover:opacity-90 transition-opacity"
        >
          Open Dashboard
          <ArrowRight className="w-4 h-4" />
        </Link>
      </nav>

      {/* ─── Hero ─── */}
      <section className="relative pt-32 pb-24 md:pt-44 md:pb-36 px-6 md:px-12 flex flex-col items-center text-center">
        {/* Background effects */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] rounded-full bg-violet-600/[0.07] blur-[120px]" />
          <div className="absolute top-1/3 left-1/3 w-[500px] h-[500px] rounded-full bg-cyan-600/[0.05] blur-[100px]" />
        </div>

        <div className="relative z-10 max-w-4xl">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-violet-500/10 border border-violet-500/20 text-violet-400 text-xs font-medium mb-8">
            <div className="w-1.5 h-1.5 rounded-full bg-violet-400 animate-pulse" />
            Powered by Tokamak Network
          </div>

          <h1 className="text-4xl md:text-6xl lg:text-7xl font-bold tracking-tight leading-[1.1] mb-6">
            The Oracle for{' '}
            <span className="bg-gradient-to-r from-violet-400 via-purple-400 to-cyan-400 bg-clip-text text-transparent">
              AI Judgments
            </span>
          </h1>

          <p className="text-lg md:text-xl text-slate-400 max-w-2xl mx-auto leading-relaxed mb-10">
            Existing oracles are limited to pre-approved data feeds and trusted operators.
            Tokamak Oracle Network lets <strong className="text-slate-200">anyone ask any question</strong> &mdash;
            multiple AI agents execute your prompt inside TEE environments, reach quorum consensus via P2P gossip,
            and submit cryptographically verified results on-chain.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              href="/overview"
              className="flex items-center gap-2 px-6 py-3 text-sm font-semibold rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 text-white hover:opacity-90 transition-opacity shadow-lg shadow-violet-500/20"
            >
              Explore Dashboard
              <ArrowRight className="w-4 h-4" />
            </Link>
            <a
              href="https://github.com/niceplugin/tokamak-oracle-network"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 px-6 py-3 text-sm font-semibold rounded-xl bg-slate-800/60 border border-slate-700/50 text-slate-200 hover:bg-slate-700/60 transition-colors"
            >
              View on GitHub
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        </div>

        {/* Scroll indicator */}
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 animate-bounce">
          <ChevronDown className="w-5 h-5 text-slate-600" />
        </div>
      </section>

      {/* ─── Problem Section ─── */}
      <section id="problem" className="relative py-24 md:py-32 px-6 md:px-12">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <span className="inline-block text-xs font-semibold tracking-widest uppercase text-rose-400 mb-3">The Problem</span>
            <h2 className="text-3xl md:text-4xl font-bold tracking-tight mb-4">
              Three Unsolved Problems in{' '}
              <span className="text-rose-400">Blockchain Oracles</span>
            </h2>
            <p className="text-slate-400 max-w-3xl mx-auto leading-relaxed">
              A blockchain is like an isolated computer with no internet connection.
              Oracles bridge this gap, but today they introduce <strong className="text-slate-200">new trust assumptions</strong> that
              limit what data can be brought on-chain, and who gets to decide what questions are asked.
            </p>
          </div>

          {/* Three Core Problems */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 max-w-5xl mx-auto mb-20">
            {/* Problem 1: Data Provider Trust */}
            <div className="p-6 rounded-2xl bg-slate-900/40 border border-rose-500/20 hover:border-rose-500/40 transition-all duration-300">
              <div className="flex items-center justify-center w-12 h-12 rounded-xl bg-rose-500/10 border border-rose-500/20 mb-5">
                <Lock className="w-6 h-6 text-rose-400" />
              </div>
              <h3 className="text-lg font-bold text-slate-100 mb-3">Data Provider Trust Crisis</h3>
              <p className="text-sm text-slate-400 leading-relaxed mb-4">
                Oracle operators sign data on-chain with a private &quot;hotkey&quot; connected to automation servers.
                If the server is hacked, that key can sign <strong className="text-slate-200">exploitative, false results</strong> and
                steal funds from smart contracts.
              </p>
              <p className="text-sm text-slate-400 leading-relaxed mb-4">
                Worse, the operator themselves may act maliciously &mdash; entering a lottery they run and rigging the result.
                Self-signed data contradicts the very purpose of blockchain: <strong className="text-slate-200">removing the need to trust a single entity</strong>.
              </p>
              <div className="p-3 rounded-lg bg-rose-500/5 border border-rose-500/10">
                <p className="text-xs text-rose-300 font-medium mb-1">Oracle Hotkey Problem</p>
                <p className="text-xs text-slate-500">Private keys on always-on servers are prime hacking targets. Unlike user wallets stored in hardware, oracle keys must be hot for automation.</p>
              </div>
            </div>

            {/* Problem 2: Limited Data Types */}
            <div className="p-6 rounded-2xl bg-slate-900/40 border border-amber-500/20 hover:border-amber-500/40 transition-all duration-300">
              <div className="flex items-center justify-center w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/20 mb-5">
                <Layers className="w-6 h-6 text-amber-400" />
              </div>
              <h3 className="text-lg font-bold text-slate-100 mb-3">Restricted Data Types</h3>
              <p className="text-sm text-slate-400 leading-relaxed mb-4">
                Current oracles are optimized for <strong className="text-slate-200">structured, numerical data</strong> &mdash;
                price feeds, random numbers, sports scores. They aggregate responses using simple
                statistics like <code className="text-xs bg-slate-800 px-1 py-0.5 rounded text-amber-300">median()</code>.
              </p>
              <p className="text-sm text-slate-400 leading-relaxed mb-4">
                But the real world runs on <strong className="text-slate-200">judgment, not just numbers</strong>.
                Questions like &quot;Is this contract safe?&quot; or &quot;Does this proposal benefit the community?&quot;
                require reasoning that no aggregation function can perform.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <div className="p-2 rounded-lg bg-amber-500/5 border border-amber-500/10 text-center">
                  <p className="text-[10px] text-amber-300 font-semibold uppercase">Supported</p>
                  <p className="text-xs text-slate-400 mt-1">ETH/USD price</p>
                </div>
                <div className="p-2 rounded-lg bg-slate-800/40 border border-slate-700/30 text-center">
                  <p className="text-[10px] text-slate-500 font-semibold uppercase">Unsupported</p>
                  <p className="text-xs text-slate-500 mt-1">Is this safe?</p>
                </div>
              </div>
            </div>

            {/* Problem 3: Permissioned Problem Setting */}
            <div className="p-6 rounded-2xl bg-slate-900/40 border border-violet-500/20 hover:border-violet-500/40 transition-all duration-300">
              <div className="flex items-center justify-center w-12 h-12 rounded-xl bg-violet-500/10 border border-violet-500/20 mb-5">
                <GitBranch className="w-6 h-6 text-violet-400" />
              </div>
              <h3 className="text-lg font-bold text-slate-100 mb-3">No Permissionless Problem Setting</h3>
              <p className="text-sm text-slate-400 leading-relaxed mb-4">
                In existing oracle networks, <strong className="text-slate-200">the operator decides</strong> which data feeds to support.
                Want a new asset price, a custom API, or a novel query? You must request it from the provider and wait for approval.
              </p>
              <p className="text-sm text-slate-400 leading-relaxed mb-4">
                <strong className="text-slate-200">Anyone</strong> should be able to pose a question to an oracle &mdash;
                not just the questions pre-approved by a centralized team.
                The current model is fundamentally <strong className="text-slate-200">permissioned</strong>.
              </p>
              <div className="p-3 rounded-lg bg-violet-500/5 border border-violet-500/10">
                <p className="text-xs text-violet-300 font-medium mb-1">The Gap</p>
                <p className="text-xs text-slate-500">Billions in smart contract value depends on data that only a handful of approved operators can provide.</p>
              </div>
            </div>
          </div>

          {/* Use cases that become possible */}
          <div className="max-w-4xl mx-auto mb-20">
            <h3 className="text-xl font-bold text-center mb-3 text-slate-200">
              Questions That Cannot Be Asked Today
            </h3>
            <p className="text-sm text-slate-400 text-center mb-8 max-w-2xl mx-auto">
              These are real queries that smart contracts need answered &mdash; but no existing oracle can handle them.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {problemItems.map((item) => (
                <div
                  key={item.title}
                  className="group relative p-6 rounded-2xl bg-slate-900/40 border border-slate-800/60 hover:border-rose-500/30 transition-all duration-300"
                >
                  <div className="flex items-start gap-4">
                    <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/20 shrink-0">
                      <item.icon className="w-5 h-5 text-rose-400" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-slate-100 mb-1">{item.title}</h3>
                      <p className="text-sm text-slate-400 italic">&quot;{item.desc.replace(/"/g, '')}&quot;</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* How Tokamak solves each problem */}
          <div className="max-w-5xl mx-auto">
            <h3 className="text-xl font-bold text-center mb-3 text-slate-200">
              How Tokamak Oracle Network Solves Each Problem
            </h3>
            <p className="text-sm text-slate-400 text-center mb-8 max-w-2xl mx-auto">
              Each of the three core problems maps to a specific architectural decision.
            </p>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {[
                {
                  problem: 'Data Provider Trust',
                  solution: 'TEE + Multi-Agent Consensus',
                  detail: 'No single operator holds a trusted key. Multiple AI agents independently execute the same prompt inside Trusted Execution Environments. Cryptographic attestation proves the code and prompt are identical. Economic staking ensures agents have skin in the game. Even if one agent is compromised, the quorum mechanism prevents false results.',
                  color: 'emerald' as const,
                },
                {
                  problem: 'Restricted Data Types',
                  solution: 'AI Judgment, Not Aggregation',
                  detail: 'Instead of computing median() on numbers, AI agents perform free-form reasoning on any prompt. Classification, risk analysis, code audits, sentiment analysis, natural language conditions \u2014 any question that can be expressed as a prompt can be answered and consensus-verified on-chain.',
                  color: 'cyan' as const,
                },
                {
                  problem: 'Permissioned Problem Setting',
                  solution: 'Permissionless Oracle Requests',
                  detail: 'Anyone can call createRequest() with any prompt and a fee. No approval needed, no waiting for feed support. The AI agent network processes the query autonomously. The requester controls prompt quality; the protocol guarantees execution consistency. Truly open and permissionless.',
                  color: 'violet' as const,
                },
              ].map((item) => {
                const cMap: Record<string, { border: string; tag: string; dot: string }> = {
                  emerald: { border: 'border-emerald-500/30', tag: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20', dot: 'bg-emerald-400' },
                  cyan: { border: 'border-cyan-500/30', tag: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20', dot: 'bg-cyan-400' },
                  violet: { border: 'border-violet-500/30', tag: 'text-violet-400 bg-violet-500/10 border-violet-500/20', dot: 'bg-violet-400' },
                };
                const c = cMap[item.color];
                return (
                  <div key={item.problem} className={cn('p-6 rounded-2xl bg-slate-900/30', 'border', c.border)}>
                    <span className={cn('inline-block text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-md border mb-3', c.tag)}>
                      Solution
                    </span>
                    <p className="text-xs text-slate-500 mb-1">Problem: {item.problem}</p>
                    <h4 className="text-base font-semibold text-slate-100 mb-3">{item.solution}</h4>
                    <p className="text-sm text-slate-400 leading-relaxed">{item.detail}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ─── Core Concept Banner ─── */}
      <section className="py-16 px-6 md:px-12 border-y border-slate-800/40 bg-slate-900/20">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-2xl md:text-3xl font-bold mb-4">
            <span className="bg-gradient-to-r from-violet-400 to-cyan-400 bg-clip-text text-transparent">
              Prompt-Deterministic Consensus
            </span>
          </h2>
          <p className="text-slate-400 leading-relaxed max-w-3xl mx-auto mb-8">
            This protocol does not determine truth. It guarantees that{' '}
            <strong className="text-slate-200">
              when multiple AI agents execute the identical prompt under identical conditions,
              the majority consensus result is finalized on-chain
            </strong>
            . The prompt is the source of truth — not reality.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-left">
            {[
              {
                label: 'Universality',
                value: 'Any prompt type — classification, summary, code analysis, risk assessment — with no restrictions.',
              },
              {
                label: 'Separation of Concerns',
                value: "Prompt quality = requester's responsibility. Execution consistency = protocol's responsibility.",
              },
              {
                label: 'Objective Verifiability',
                value: '"Truth" is subjective, but "did agents agree on the same prompt?" is objectively verifiable.',
              },
            ].map((item) => (
              <div key={item.label} className="p-5 rounded-xl bg-slate-800/30 border border-slate-700/30">
                <p className="text-xs font-semibold text-violet-400 uppercase tracking-wider mb-2">{item.label}</p>
                <p className="text-sm text-slate-300 leading-relaxed">{item.value}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── How It Works ─── */}
      <section id="how-it-works" className="py-24 md:py-32 px-6 md:px-12">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-16">
            <span className="inline-block text-xs font-semibold tracking-widest uppercase text-cyan-400 mb-3">How It Works</span>
            <h2 className="text-3xl md:text-4xl font-bold tracking-tight mb-4">
              Oracle Lifecycle in{' '}
              <span className="text-cyan-400">5 Phases</span>
            </h2>
            <p className="text-slate-400 max-w-xl mx-auto">
              From request creation to finalized on-chain result — secured by staking, quorum, dispute resolution, and TEE attestation.
            </p>
          </div>

          {/* Steps */}
          <div className="relative space-y-0">
            {steps.map((step, i) => {
              const colors = stepColors[step.color];
              return (
                <div key={step.num} className="relative flex gap-6 md:gap-10 pb-12 last:pb-0">
                  {/* Timeline line */}
                  <div className="flex flex-col items-center">
                    <div
                      className={cn(
                        'w-4 h-4 rounded-full shadow-lg shrink-0 z-10',
                        colors.dot,
                      )}
                    />
                    {i < steps.length - 1 && (
                      <div className="w-px flex-1 bg-gradient-to-b from-slate-700/60 to-slate-800/20 mt-1" />
                    )}
                  </div>

                  {/* Content */}
                  <div className="flex-1 -mt-1">
                    <div className={cn('inline-flex items-center gap-2 px-2.5 py-1 rounded-md text-xs font-mono font-bold border mb-3', colors.badge)}>
                      PHASE {step.num}
                    </div>
                    <h3 className="text-lg font-semibold text-slate-100 mb-2">{step.title}</h3>
                    <p className="text-sm text-slate-400 leading-relaxed max-w-lg">{step.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ─── Comparison Table ─── */}
      <section id="comparison" className="py-24 md:py-32 px-6 md:px-12 bg-slate-900/20 border-y border-slate-800/40">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <span className="inline-block text-xs font-semibold tracking-widest uppercase text-amber-400 mb-3">Comparison</span>
            <h2 className="text-3xl md:text-4xl font-bold tracking-tight mb-4">
              Legacy Oracles vs{' '}
              <span className="bg-gradient-to-r from-violet-400 to-cyan-400 bg-clip-text text-transparent">
                Tokamak Oracle Network
              </span>
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-700/50">
                  <th className="text-left py-4 px-4 text-slate-500 font-medium uppercase tracking-wider text-xs w-1/5">Aspect</th>
                  <th className="text-left py-4 px-4 text-slate-500 font-medium uppercase tracking-wider text-xs w-2/5">Legacy Oracles</th>
                  <th className="text-left py-4 px-4 text-xs w-2/5">
                    <span className="bg-gradient-to-r from-violet-400 to-cyan-400 bg-clip-text text-transparent font-bold uppercase tracking-wider">
                      Tokamak Oracle
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {comparisonRows.map((row) => (
                  <tr key={row.aspect} className="border-b border-slate-800/30 hover:bg-slate-800/10 transition-colors">
                    <td className="py-4 px-4 text-slate-300 font-medium">{row.aspect}</td>
                    <td className="py-4 px-4 text-slate-500">{row.legacy}</td>
                    <td className="py-4 px-4 text-slate-200">{row.tokamak}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* ─── Features Grid ─── */}
      <section id="features" className="py-24 md:py-32 px-6 md:px-12">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <span className="inline-block text-xs font-semibold tracking-widest uppercase text-violet-400 mb-3">Features</span>
            <h2 className="text-3xl md:text-4xl font-bold tracking-tight mb-4">
              Built for Trustless AI Consensus
            </h2>
            <p className="text-slate-400 max-w-xl mx-auto">
              Every component is designed to ensure that AI judgments are economically secured and cryptographically verified.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {features.map((f) => (
              <div
                key={f.title}
                className="group p-6 rounded-2xl bg-slate-900/40 border border-slate-800/50 hover:border-violet-500/30 hover:bg-slate-900/60 transition-all duration-300"
              >
                <div className="flex items-center justify-center w-11 h-11 rounded-xl bg-violet-500/10 border border-violet-500/20 mb-4 group-hover:bg-violet-500/15 transition-colors">
                  <f.icon className="w-5 h-5 text-violet-400" />
                </div>
                <h3 className="text-base font-semibold text-slate-100 mb-2">{f.title}</h3>
                <p className="text-sm text-slate-400 leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── Architecture Diagram (simplified) ─── */}
      <section className="py-24 md:py-32 px-6 md:px-12 bg-slate-900/20 border-y border-slate-800/40">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <span className="inline-block text-xs font-semibold tracking-widest uppercase text-emerald-400 mb-3">Architecture</span>
            <h2 className="text-3xl md:text-4xl font-bold tracking-tight mb-4">
              Three-Layer Design
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              {
                layer: 'On-Chain Layer',
                desc: 'Smart contracts for oracle requests, staking & slashing, dispute resolution, liveness monitoring, and the ERC-8004 identity registry.',
                items: ['OracleRequestManager', 'StakingManager', 'DisputeResolution', 'LivenessMonitor', 'RewardPool', 'ERC-8004 Registry'],
                color: 'violet',
              },
              {
                layer: 'P2P Network',
                desc: 'libp2p-based gossipsub for broadcast of judgments, heartbeats, and votes. Noise Protocol encryption. Request-response for 1:1 verification.',
                items: ['gossipsub pub/sub', 'Noise Protocol', 'Kademlia DHT', 'yamux multiplexing'],
                color: 'cyan',
              },
              {
                layer: 'AI Agent Runtime',
                desc: 'Each agent runs inside a TEE (Phala Network in production, mock for MVP). Performs AI inference, signs results, manages wallet & on-chain interaction.',
                items: ['AI Inference Engine', 'TEE Attestor', 'Signing & Wallet', 'State Machine', 'Heartbeat Manager'],
                color: 'emerald',
              },
            ].map((l) => {
              const colorMap: Record<string, { border: string; tag: string; dot: string }> = {
                violet: { border: 'border-violet-500/20', tag: 'text-violet-400 bg-violet-500/10', dot: 'bg-violet-400' },
                cyan: { border: 'border-cyan-500/20', tag: 'text-cyan-400 bg-cyan-500/10', dot: 'bg-cyan-400' },
                emerald: { border: 'border-emerald-500/20', tag: 'text-emerald-400 bg-emerald-500/10', dot: 'bg-emerald-400' },
              };
              const c = colorMap[l.color];
              return (
                <div
                  key={l.layer}
                  className={cn('p-6 rounded-2xl bg-slate-900/40 border', c.border)}
                >
                  <span className={cn('inline-block text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-md mb-4', c.tag)}>
                    {l.layer}
                  </span>
                  <p className="text-sm text-slate-400 leading-relaxed mb-4">{l.desc}</p>
                  <ul className="space-y-1.5">
                    {l.items.map((item) => (
                      <li key={item} className="flex items-center gap-2 text-xs text-slate-300">
                        <div className={cn('w-1 h-1 rounded-full', c.dot)} />
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ─── Slashing Parameters ─── */}
      <section className="py-24 md:py-32 px-6 md:px-12">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <span className="inline-block text-xs font-semibold tracking-widest uppercase text-rose-400 mb-3">Economic Security</span>
            <h2 className="text-3xl md:text-4xl font-bold tracking-tight mb-4">
              Slashing Keeps Agents Honest
            </h2>
            <p className="text-slate-400 max-w-xl mx-auto">
              Slashing is not punishment for "wrong answers" — it's an economic penalty for{' '}
              <strong className="text-slate-200">deviating from prompt-execution consensus</strong>.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              { reason: 'Dissent Result Submission', rate: '10%', desc: 'Submitted a result that lost the dispute' },
              { reason: 'Minority Vote', rate: '5%', desc: 'Voted for the losing side in dispute resolution' },
              { reason: 'Inactivity (1st)', rate: '2%', desc: 'Failed to respond to on-chain liveness challenge' },
              { reason: 'Inactivity (Repeat)', rate: '5%', desc: 'Repeated liveness failure — cumulative penalty' },
            ].map((s) => (
              <div key={s.reason} className="p-5 rounded-xl bg-slate-900/40 border border-slate-800/50">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-sm font-semibold text-slate-200">{s.reason}</h4>
                  <span className="text-lg font-bold text-rose-400 tabular-nums">{s.rate}</span>
                </div>
                <p className="text-xs text-slate-500">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── CTA ─── */}
      <section className="relative py-24 md:py-32 px-6 md:px-12">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[600px] h-[400px] rounded-full bg-violet-600/[0.06] blur-[100px]" />
        </div>
        <div className="relative z-10 max-w-3xl mx-auto text-center">
          <h2 className="text-3xl md:text-4xl font-bold tracking-tight mb-4">
            Ready to Explore?
          </h2>
          <p className="text-slate-400 mb-8 max-w-lg mx-auto">
            View live agent status, oracle requests, staking positions, and dispute outcomes on the network dashboard.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              href="/overview"
              className="flex items-center gap-2 px-6 py-3 text-sm font-semibold rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 text-white hover:opacity-90 transition-opacity shadow-lg shadow-violet-500/20"
            >
              Open Dashboard
              <ArrowRight className="w-4 h-4" />
            </Link>
            <a
              href="https://github.com/niceplugin/tokamak-oracle-network"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 px-6 py-3 text-sm font-semibold rounded-xl bg-slate-800/60 border border-slate-700/50 text-slate-200 hover:bg-slate-700/60 transition-colors"
            >
              GitHub Repository
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        </div>
      </section>

      {/* ─── Footer ─── */}
      <footer className="border-t border-slate-800/40 py-8 px-6 md:px-12">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="flex items-center justify-center w-6 h-6 rounded-md bg-gradient-to-br from-violet-600 to-cyan-500">
              <Hexagon className="w-3 h-3 text-white" />
            </div>
            <span className="text-xs font-semibold text-slate-400">Tokamak Oracle Network</span>
          </div>
          <p className="text-xs text-slate-600">
            AI Agent-based Decentralized Oracle · Prompt-Deterministic Consensus · ERC-8004
          </p>
        </div>
      </footer>
    </div>
  );
}
