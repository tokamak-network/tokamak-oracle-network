'use client';

import { useState, useMemo } from 'react';
import { useAccount, useSwitchChain } from 'wagmi';
import {
  PlusCircle,
  Send,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Info,
  Clock,
  BarChart3,
  FileEdit,
  ShieldAlert,
  Coins,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useCreateRequest } from '@/hooks/useCreateRequest';
import { useNetworkStats } from '@/hooks/useNetworkStats';
import { shortenHash } from '@/lib/utils';
import { UpbitPresetForm } from '@/components/create/UpbitPresetForm';

type CreateTab = 'custom' | 'upbit-preset';
type ResponseFormat = 'YES_NO' | 'UP_DOWN';

const RESPONSE_FORMATS: { value: ResponseFormat; label: string; description: string; example: string }[] = [
  { value: 'YES_NO', label: 'YES / NO', description: '이진 판단 질문', example: '"Will BTC close above $100K today?" → YES' },
  { value: 'UP_DOWN', label: 'UP / DOWN', description: '방향성 예측', example: '"Will ETH price go up in the next hour?" → UP' },
];

const DEADLINE_PRESETS = [
  { label: '5m', seconds: 300 },
  { label: '15m', seconds: 900 },
  { label: '30m', seconds: 1800 },
  { label: '1h', seconds: 3600 },
  { label: '6h', seconds: 21600 },
  { label: '24h', seconds: 86400 },
] as const;

/** Convert a Date to the `datetime-local` input value in local timezone */
function toDatetimeLocal(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${d}T${hh}:${mm}`;
}

/** Format seconds to a human-readable duration string */
function formatDuration(s: number): string {
  if (s < 60) return `${s}s`;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const parts: string[] = [];
  if (h > 0) parts.push(`${h}h`);
  if (m > 0) parts.push(`${m}m`);
  if (sec > 0) parts.push(`${sec}s`);
  return parts.join(' ');
}

export default function CreateRequestPage() {
  const { isConnected, chainId: currentChainId } = useAccount();
  const { switchChain } = useSwitchChain();
  const stats = useNetworkStats();
  const { 
    createRequest, 
    approveTon, 
    isAllowanceSufficient, 
    hash, 
    isPending, 
    isConfirming, 
    isSuccess, 
    error 
  } = useCreateRequest();

  const targetChainId = Number(process.env.NEXT_PUBLIC_CHAIN_ID || '31337');
  const isWrongNetwork = isConnected && currentChainId !== targetChainId;

  const [activeTab, setActiveTab] = useState<CreateTab>('custom');
  const [responseFormat, setResponseFormat] = useState<ResponseFormat>('YES_NO');
  const [prompt, setPrompt] = useState('');
  const [quorum, setQuorum] = useState(4);
  const [startTime, setStartTime] = useState(300); // default 5m
  const [selectedStartPreset, setSelectedStartPreset] = useState<number | 'custom'>(300);
  const [customStartDatetime, setCustomStartDatetime] = useState('');
  const [deadline, setDeadline] = useState(600); // default 10m
  const [selectedPreset, setSelectedPreset] = useState<number | 'custom'>(600);
  const [customDatetime, setCustomDatetime] = useState('');
  const [disputeWindow, setDisputeWindow] = useState(60);
  const [oracleType, setOracleType] = useState<'ONE_TIME' | 'PERIODICAL'>('ONE_TIME');
  const [interval, setIntervalVal] = useState(3600); // default 1h

  const activeAgents = Number(stats.activeAgents || 0);

  // Minimum start time: now + 2 minutes (to avoid race conditions)
  const minStartDatetime = useMemo(() => {
    return toDatetimeLocal(new Date(Date.now() + 120_000));
  }, []);

  // Minimum deadline datetime-local value: startTime + 1 minute
  const minDeadlineDatetime = useMemo(() => {
    const d = new Date(Date.now() + (startTime + 60) * 1000);
    return toDatetimeLocal(d);
  }, [startTime]);

  const handleStartPresetClick = (seconds: number) => {
    setSelectedStartPreset(seconds);
    setStartTime(seconds);
    setCustomStartDatetime('');
    
    // Ensure deadline is after startTime
    if (deadline <= seconds) {
        setDeadline(seconds + 300);
        setSelectedPreset(seconds + 300);
    }
  };

  const handleCustomStartToggle = () => {
    setSelectedStartPreset('custom');
    const defaultDate = new Date(Date.now() + 600_000); // 10m later
    const dtLocal = toDatetimeLocal(defaultDate);
    setCustomStartDatetime(dtLocal);
    setStartTime(600);
    
    if (deadline <= 600) {
        setDeadline(900);
        setSelectedPreset(900);
    }
  };

  const handleCustomStartDatetimeChange = (value: string) => {
    setCustomStartDatetime(value);
    if (value) {
      const target = new Date(value).getTime();
      const now = Date.now();
      const diff = Math.max(0, Math.floor((target - now) / 1000));
      setStartTime(diff);
      
      if (deadline <= diff) {
          setDeadline(diff + 300);
          setSelectedPreset('custom');
          setCustomDatetime(toDatetimeLocal(new Date(now + (diff + 300) * 1000)));
      }
    }
  };

  const handlePresetClick = (seconds: number) => {
    setSelectedPreset(seconds);
    setDeadline(seconds);
    setCustomDatetime('');
  };

  const handleCustomToggle = () => {
    setSelectedPreset('custom');
    // Default custom to 1 hour from now or startTime + 1h
    const defaultDate = new Date(Date.now() + (startTime + 3600) * 1000);
    const dtLocal = toDatetimeLocal(defaultDate);
    setCustomDatetime(dtLocal);
    setDeadline(startTime + 3600);
  };

  const handleCustomDatetimeChange = (value: string) => {
    setCustomDatetime(value);
    if (value) {
      const target = new Date(value).getTime();
      const now = Date.now();
      const diff = Math.max(startTime + 60, Math.floor((target - now) / 1000));
      setDeadline(diff);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;

    if (!isAllowanceSufficient) {
      approveTon();
      return;
    }

    const nowSeconds = Math.floor(Date.now() / 1000);

    // Build structured queryURI with responseFormat
    const queryPayload = JSON.stringify({
      prompt: prompt.trim(),
      responseFormat,
    });

    createRequest({
      prompt: queryPayload,
      responseFormat,
      quorumRequired: quorum,
      startTime: nowSeconds + startTime,
      deadline: nowSeconds + deadline,
      disputeWindowSeconds: disputeWindow,
      interval: oracleType === 'PERIODICAL' ? interval : 0,
    });
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="page-title">Create Oracle Request</h1>
        <p className="page-subtitle">
          Submit a prompt for AI agents to reach consensus on
        </p>
      </div>

      {/* Network Warning */}
      {isWrongNetwork && (
        <div className="glass-card p-4 border-rose-500/20 bg-rose-500/5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <ShieldAlert className="w-5 h-5 text-rose-500" />
            <div>
              <p className="text-sm font-semibold text-rose-500">Wrong Network</p>
              <p className="text-xs text-slate-400">Please switch to the correct network (Chain {targetChainId}) to continue.</p>
            </div>
          </div>
          <button
            onClick={() => switchChain({ chainId: targetChainId })}
            className="px-3 py-1.5 rounded-lg bg-rose-500 text-white text-xs font-bold hover:bg-rose-600 transition-colors"
          >
            Switch Network
          </button>
        </div>
      )}

      {/* Tab Selector */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('custom')}
          className={cn(
            'flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold border transition-all duration-150',
            activeTab === 'custom'
              ? 'bg-brand/15 border-brand/40 text-brand shadow-sm shadow-brand/10'
              : 'bg-slate-800/60 border-slate-700/50 text-slate-400 hover:border-slate-600 hover:text-slate-300',
          )}
        >
          <FileEdit className="w-4 h-4" />
          Custom
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('upbit-preset')}
          className={cn(
            'flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold border transition-all duration-150',
            activeTab === 'upbit-preset'
              ? 'bg-brand/15 border-brand/40 text-brand shadow-sm shadow-brand/10'
              : 'bg-slate-800/60 border-slate-700/50 text-slate-400 hover:border-slate-600 hover:text-slate-300',
          )}
        >
          <BarChart3 className="w-4 h-4" />
          Upbit Candle Preset
        </button>
      </div>

      {/* Upbit Preset Tab */}
      {activeTab === 'upbit-preset' && <UpbitPresetForm />}

      {/* Custom Tab */}
      {activeTab === 'custom' && (
      <>
        {/* Info banner */}
        <div className="glass-card p-4 flex items-start gap-3">
          <Info className="w-4 h-4 text-brand mt-0.5 flex-shrink-0" />
          <div className="text-xs text-slate-400 leading-relaxed">
            <p>
              <span className="text-slate-200 font-medium">Prompt-Deterministic Consensus:</span>{' '}
              AI 에이전트들이 독립적으로 프롬프트를 실행하고 합의된 결과를 도출합니다.
            </p>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Oracle Type Selection */}
          <div className="glass-card p-5 space-y-4">
            <label className="input-label flex items-center gap-2">
              <PlusCircle className="w-3.5 h-3.5 text-brand" />
              Oracle Type
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setOracleType('ONE_TIME')}
                className={cn(
                  'flex flex-col items-center px-4 py-3 rounded-lg border transition-all',
                  oracleType === 'ONE_TIME' ? 'bg-brand/15 border-brand/50 text-brand' : 'bg-slate-800/40 border-slate-700/50 text-slate-400'
                )}
              >
                <span className="text-sm font-bold">One-time</span>
                <span className="text-[10px]">Executes once at start time</span>
              </button>
              <button
                type="button"
                onClick={() => setOracleType('PERIODICAL')}
                className={cn(
                  'flex flex-col items-center px-4 py-3 rounded-lg border transition-all',
                  oracleType === 'PERIODICAL' ? 'bg-brand/15 border-brand/50 text-brand' : 'bg-slate-800/40 border-slate-700/50 text-slate-400'
                )}
              >
                <span className="text-sm font-bold">Periodical</span>
                <span className="text-[10px]">Executes every fixed interval</span>
              </button>
            </div>

            {oracleType === 'PERIODICAL' && (
              <div className="pt-2 animate-in fade-in slide-in-from-top-2">
                <label className="text-[11px] text-slate-500 mb-1.5 block">Execution Interval</label>
                <div className="grid grid-cols-3 gap-2">
                  {[300, 600, 1800, 3600, 21600, 86400].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setIntervalVal(s)}
                      className={cn(
                        'px-3 py-1.5 rounded-md text-[10px] font-semibold border transition-all',
                        interval === s ? 'bg-brand/20 border-brand/50 text-brand' : 'bg-slate-800 border-slate-700 text-slate-500'
                      )}
                    >
                      {s === 300 ? '5m' : s === 600 ? '10m' : s === 1800 ? '30m' : s === 3600 ? '1h' : s === 21600 ? '6h' : '1d'}
                    </button>
                  ))}
                  <div className="flex-1 min-w-[80px]">
                    <input
                      type="number"
                      value={interval}
                      onChange={(e) => setIntervalVal(Number(e.target.value))}
                      className="input-field py-1 px-3 text-xs"
                      placeholder="Sec"
                    />
                  </div>
                </div>
                <p className="text-[10px] text-slate-600 mt-2">
                  Oracle will run every <span className="text-brand font-medium">{formatDuration(interval)}</span>
                </p>
              </div>
            )}
          </div>

          {/* Prompt */}
          <div className="glass-card p-5 space-y-4">
            <label className="input-label flex items-center gap-2">
              <PlusCircle className="w-3.5 h-3.5 text-brand" />
              Prompt / Query
            </label>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder='예: "다음 텍스트의 감성을 POSITIVE, NEGATIVE, NEUTRAL 중 하나로 분류하세요..."'
              rows={5}
              className="input-field resize-none"
            />
          </div>

          {/* Response Format */}
          <div className="glass-card p-5 space-y-4">
            <label className="input-label flex items-center gap-2">
              <BarChart3 className="w-3.5 h-3.5 text-brand" />
              Response Format
            </label>
            <div className="grid grid-cols-2 gap-2">
              {RESPONSE_FORMATS.map((fmt) => (
                <button
                  key={fmt.value}
                  type="button"
                  onClick={() => setResponseFormat(fmt.value)}
                  className={cn(
                    'flex flex-col items-start px-3.5 py-3 rounded-lg text-xs border transition-all duration-150',
                    responseFormat === fmt.value
                      ? 'bg-brand/15 border-brand/40 shadow-sm shadow-brand/10'
                      : 'bg-slate-800/40 border-slate-700/40 hover:border-slate-600',
                  )}
                >
                  <span className={cn(
                    'font-bold text-sm',
                    responseFormat === fmt.value ? 'text-brand' : 'text-slate-300',
                  )}>
                    {fmt.label}
                  </span>
                  <span className="text-slate-500 mt-0.5">{fmt.description}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Timing */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Start Time */}
            <div className="glass-card p-5 space-y-4">
              <label className="input-label flex items-center gap-2">
                <Clock className="w-3.5 h-3.5 text-brand" />
                Start Time
              </label>
              <div className="flex flex-wrap gap-2">
                {[300, 900, 3600].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => handleStartPresetClick(s)}
                    className={cn(
                      'px-2 py-1.5 rounded-lg text-[10px] font-semibold border transition-all duration-150',
                      selectedStartPreset === s ? 'bg-brand/20 border-brand/50 text-brand' : 'bg-slate-800/60 border-slate-700/50'
                    )}
                  >
                    {formatDuration(s)}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={handleCustomStartToggle}
                  className={cn(
                    'px-2 py-1.5 rounded-lg text-[10px] font-semibold border transition-all duration-150',
                    selectedStartPreset === 'custom' ? 'bg-brand/20 border-brand/50 text-brand' : 'bg-slate-800/60 border-slate-700/50'
                  )}
                >
                  Custom
                </button>
              </div>
              {selectedStartPreset === 'custom' && (
                <input
                  type="datetime-local"
                  value={customStartDatetime}
                  onChange={(e) => handleCustomStartDatetimeChange(e.target.value)}
                  min={minStartDatetime}
                  className="input-field [color-scheme:dark] text-[11px]"
                />
              )}
              <p className="text-[10px] text-slate-500">
                Starts in {formatDuration(startTime)}
              </p>
            </div>

            {/* Deadline */}
            <div className="glass-card p-5 space-y-4">
              <label className="input-label flex items-center gap-2">
                <Clock className="w-3.5 h-3.5 text-brand" />
                Deadline
              </label>
              <div className="flex flex-wrap gap-2">
                {[300, 900, 1800, 3600].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => handlePresetClick(s)}
                    className={cn(
                      'px-2 py-1.5 rounded-lg text-[10px] font-semibold border transition-all duration-150',
                      selectedPreset === s ? 'bg-brand/20 border-brand/50 text-brand' : 'bg-slate-800/60 border-slate-700/50'
                    )}
                  >
                    {formatDuration(s)}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={handleCustomToggle}
                  className={cn(
                    'px-2 py-1.5 rounded-lg text-[10px] font-semibold border transition-all duration-150',
                    selectedPreset === 'custom' ? 'bg-brand/20 border-brand/50 text-brand' : 'bg-slate-800/60 border-slate-700/50'
                  )}
                >
                  Custom
                </button>
              </div>
              {selectedPreset === 'custom' && (
                <input
                  type="datetime-local"
                  value={customDatetime}
                  onChange={(e) => handleCustomDatetimeChange(e.target.value)}
                  min={minDeadlineDatetime}
                  className="input-field [color-scheme:dark] text-[11px]"
                />
              )}
              <p className="text-[10px] text-slate-500">
                Duration: {formatDuration(deadline)}
              </p>
            </div>
          </div>

          {/* Quorum & Dispute */}
          <div className="glass-card p-5 grid grid-cols-2 gap-4">
            <div>
              <label className="input-label">Quorum</label>
              <input
                type="number"
                value={quorum}
                onChange={(e) => setQuorum(Number(e.target.value))}
                className="input-field"
              />
            </div>
            <div>
              <label className="input-label">Dispute Window (s)</label>
              <input
                type="number"
                value={disputeWindow}
                onChange={(e) => setDisputeWindow(Number(e.target.value))}
                className="input-field"
              />
            </div>
          </div>

          {/* Fee Info */}
          <div className="glass-card p-4 border-brand/20 bg-brand/5 flex items-center gap-3">
            <Coins className="w-5 h-5 text-brand" />
            <div className="text-xs">
              <p className="text-slate-200 font-bold text-sm">생성 비용: 1,000 TON</p>
              <p className="text-slate-500">오라클 유형 생성 시 1,000 TON의 수수료가 부과됩니다.</p>
            </div>
          </div>

          {/* Submit */}
          {!isConnected ? (
            <div className="glass-card p-5 text-center text-sm text-slate-400">
              Connect wallet to continue
            </div>
          ) : (
            <button
              type="submit"
              disabled={isPending || isConfirming || !prompt.trim()}
              className="btn-primary w-full flex items-center justify-center gap-2 py-3"
            >
              {isPending || isConfirming ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Processing...
                </>
              ) : !isAllowanceSufficient ? (
                <>Approve 1,000 TON</>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  Create Oracle Request
                </>
              )}
            </button>
          )}

          {/* Result */}
          {isSuccess && hash && (
            <div className="glass-card p-4 border-emerald-500/20 bg-emerald-500/5 text-xs text-emerald-400 font-mono">
              Success: {shortenHash(hash, 20)}
            </div>
          )}
        </form>
      </>
      )}
    </div>
  );
}
