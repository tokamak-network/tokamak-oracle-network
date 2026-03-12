'use client';

import { useState, useEffect, useRef } from 'react';
import { Send, MessageCircle, TrendingUp, TrendingDown } from 'lucide-react';
import { Hex } from 'viem';
import { useAccount } from 'wagmi';
import { cn, shortenAddress } from '@/lib/utils';
import {
  BattleComment,
  BATTLE_EMOJIS,
  getComments,
  addComment,
  getReactions,
  toggleReaction,
  BattleReactions,
} from '@/lib/battleStorage';
import { BattleParticipantAvatar } from './BattleParticipantAvatar';

interface BattleCommentSectionProps {
  gameKey: Hex;
  participants: Array<{ address: Hex; prediction: boolean }>;
  responseFormat: 0 | 1;
  className?: string;
}

export function BattleCommentSection({
  gameKey,
  participants,
  responseFormat,
  className,
}: BattleCommentSectionProps) {
  const { address, isConnected } = useAccount();
  const [comments, setComments] = useState<BattleComment[]>([]);
  const [reactions, setReactions] = useState<BattleReactions>({ gameKey, counts: {}, userReactions: [] });
  const [newComment, setNewComment] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  // Load data
  useEffect(() => {
    setComments(getComments(gameKey));
    setReactions(getReactions(gameKey));

    const handleComment = () => setComments(getComments(gameKey));
    const handleReaction = () => setReactions(getReactions(gameKey));
    window.addEventListener('battleCommentAdded', handleComment);
    window.addEventListener('battleReactionUpdated', handleReaction);
    return () => {
      window.removeEventListener('battleCommentAdded', handleComment);
      window.removeEventListener('battleReactionUpdated', handleReaction);
    };
  }, [gameKey]);

  // Auto-scroll on new comments
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [comments.length]);

  const handleSend = () => {
    if (!address || !newComment.trim()) return;

    const participation = participants.find(
      p => p.address.toLowerCase() === address.toLowerCase(),
    );

    const comment: BattleComment = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      gameKey,
      author: address,
      text: newComment.trim(),
      createdAt: Date.now(),
      prediction: participation?.prediction,
    };

    addComment(comment);
    setNewComment('');
  };

  const handleReaction = (emoji: string) => {
    const updated = toggleReaction(gameKey, emoji);
    setReactions(updated);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const getPredictionBadge = (prediction?: boolean) => {
    if (prediction === undefined) return null;
    const label = prediction
      ? (responseFormat === 0 ? 'YES' : 'UP')
      : (responseFormat === 0 ? 'NO' : 'DOWN');
    const Icon = prediction ? TrendingUp : TrendingDown;
    return (
      <span className={cn(
        'inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold border',
        prediction
          ? 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20'
          : 'text-rose-400 bg-rose-500/10 border-rose-500/20',
      )}>
        <Icon className="w-2.5 h-2.5" />
        {label}
      </span>
    );
  };

  return (
    <div className={cn('glass-card rounded-xl overflow-hidden', className)}>
      {/* Header */}
      <div className="p-5 border-b border-slate-800/40">
        <h3 className="text-lg font-bold text-slate-200 flex items-center gap-2">
          <MessageCircle className="w-5 h-5 text-brand" />
          Live Comments
          {comments.length > 0 && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-brand/10 text-brand border border-brand/20">
              {comments.length}
            </span>
          )}
        </h3>
      </div>

      {/* Emoji Reactions */}
      <div className="px-5 py-3 border-b border-slate-800/30 flex items-center gap-2 flex-wrap">
        {BATTLE_EMOJIS.map(emoji => {
          const count = reactions.counts[emoji] ?? 0;
          const isActive = reactions.userReactions.includes(emoji);
          return (
            <button
              key={emoji}
              onClick={() => handleReaction(emoji)}
              className={cn(
                'flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-sm transition-all duration-200',
                isActive
                  ? 'bg-brand/10 border-brand/30 scale-105'
                  : 'bg-slate-900/40 border-slate-800/30 hover:bg-slate-800/40 hover:scale-105',
              )}
            >
              <span>{emoji}</span>
              {count > 0 && (
                <span className={cn(
                  'text-[10px] font-bold',
                  isActive ? 'text-brand' : 'text-slate-500',
                )}>
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Comments List */}
      <div className="p-3 space-y-1.5 max-h-64 overflow-y-auto custom-scrollbar min-h-[80px]">
        {comments.length === 0 ? (
          <div className="text-center py-6 text-slate-600">
            <MessageCircle className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p className="text-xs">No comments yet</p>
            <p className="text-[10px] mt-0.5">Be the first to comment!</p>
          </div>
        ) : (
          comments.map(comment => {
            const isMe = address && comment.author.toLowerCase() === address.toLowerCase();
            return (
              <div
                key={comment.id}
                className={cn(
                  'flex gap-2.5 p-2.5 rounded-xl transition-colors',
                  isMe ? 'bg-brand/5' : 'hover:bg-slate-900/30',
                )}
              >
                <BattleParticipantAvatar address={comment.author} size="sm" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 mb-0.5">
                    <span className="text-xs font-bold text-slate-300 font-mono">
                      {shortenAddress(comment.author, 4)}
                    </span>
                    {isMe && (
                      <span className="text-[9px] font-bold text-brand">Me</span>
                    )}
                    {getPredictionBadge(comment.prediction)}
                    <span className="ml-auto text-[9px] text-slate-600">
                      {formatTime(comment.createdAt)}
                    </span>
                  </div>
                  <p className="text-sm text-slate-300 break-words">{comment.text}</p>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="p-3 border-t border-slate-800/40">
        {isConnected ? (
          <div className="flex gap-2">
            <input
              value={newComment}
              onChange={e => setNewComment(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Write a comment..."
              maxLength={200}
              className="flex-1 px-3 py-2.5 rounded-xl bg-slate-900/50 border border-slate-700/40 text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand/40 transition-all"
            />
            <button
              onClick={handleSend}
              disabled={!newComment.trim()}
              className={cn(
                'p-2.5 rounded-xl border transition-all',
                newComment.trim()
                  ? 'bg-brand/10 border-brand/30 text-brand hover:bg-brand/20'
                  : 'bg-slate-900/30 border-slate-800/30 text-slate-600',
              )}
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <p className="text-xs text-slate-500 text-center py-2">
            Connect your wallet to leave a comment
          </p>
        )}
      </div>
    </div>
  );
}

function formatTime(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
}
