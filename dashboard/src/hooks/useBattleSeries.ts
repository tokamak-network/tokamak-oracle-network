'use client';

import { useState, useEffect, useCallback } from 'react';
import { Hex, parseEther } from 'viem';
import { useAccount } from 'wagmi';
import {
  OffchainBattleSeries,
  SeriesFormat,
  SeriesRound,
  getAllSeries,
  getSeries,
  saveSeries,
  deleteSeries,
  generateSeriesId,
  updateSeriesRound,
  saveOffchainGame,
  getOffchainGame,
  type OffchainBattleGame,
} from '@/lib/battleStorage';
import { generateGameKey } from '@/lib/battleSigning';

const FORMAT_CONFIG: Record<SeriesFormat, { totalRounds: number; winThreshold: number }> = {
  BEST_OF_3: { totalRounds: 3, winThreshold: 2 },
  BEST_OF_5: { totalRounds: 5, winThreshold: 3 },
  BEST_OF_7: { totalRounds: 7, winThreshold: 4 },
};

export interface CreateSeriesParams {
  title: string;
  prompt: string;
  responseFormat: 0 | 1;
  betAmount: bigint;
  format: SeriesFormat;
  roundInterval: number; // seconds
  firstRoundExecuteAt: bigint; // unix timestamp
  disputeWindow: bigint;
  maxParticipants?: number;
}

export function useBattleSeries() {
  const { address } = useAccount();
  const [seriesList, setSeriesList] = useState<OffchainBattleSeries[]>([]);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(() => {
    setSeriesList(getAllSeries());
  }, []);

  useEffect(() => {
    refresh();
    const handle = () => refresh();
    window.addEventListener('battleSeriesUpdated', handle);
    window.addEventListener('battleSeriesDeleted', handle);
    return () => {
      window.removeEventListener('battleSeriesUpdated', handle);
      window.removeEventListener('battleSeriesDeleted', handle);
    };
  }, [refresh]);

  const createSeries = useCallback(
    (params: CreateSeriesParams): string | null => {
      if (!address) return null;
      setLoading(true);
      try {
        const config = FORMAT_CONFIG[params.format];
        const seriesId = generateSeriesId();

        const rounds: SeriesRound[] = Array.from({ length: config.totalRounds }, (_, i) => ({
          roundNumber: i + 1,
          gameKey: null,
          status: i === 0 ? 'RECRUITING' : 'PENDING',
        }));

        // Create the first round game
        const firstGameKey = generateGameKey(address, Date.now());
        rounds[0].gameKey = firstGameKey;

        const series: OffchainBattleSeries = {
          seriesId,
          creator: address,
          title: params.title,
          prompt: params.prompt,
          responseFormat: params.responseFormat,
          betAmount: params.betAmount.toString(),
          format: params.format,
          totalRounds: config.totalRounds,
          winThreshold: config.winThreshold,
          roundInterval: params.roundInterval,
          firstRoundExecuteAt: params.firstRoundExecuteAt.toString(),
          disputeWindow: params.disputeWindow.toString(),
          maxParticipants: params.maxParticipants,
          createdAt: Date.now(),
          status: 'RECRUITING',
          participants: [],
          rounds,
          score: { yes: 0, no: 0 },
        };

        // Create the offchain battle game for round 1
        const roundPrompt = `[Series R1/${config.totalRounds}] ${params.prompt}`;
        const firstGame: OffchainBattleGame = {
          gameKey: firstGameKey,
          creator: address,
          prompt: roundPrompt,
          executeAt: params.firstRoundExecuteAt,
          betAmount: params.betAmount,
          responseFormat: params.responseFormat,
          deadline: BigInt(Math.floor(Date.now() / 1000) + 3600),
          disputeWindow: params.disputeWindow,
          createdAt: Date.now(),
          status: 'RECRUITING',
          maxParticipants: params.maxParticipants,
          participants: [],
        };

        saveOffchainGame(firstGame);
        saveSeries(series);
        refresh();
        return seriesId;
      } catch (error) {
        console.error('Failed to create series:', error);
        return null;
      } finally {
        setLoading(false);
      }
    },
    [address, refresh],
  );

  const removeSeries = useCallback(
    (seriesId: string) => {
      deleteSeries(seriesId);
      refresh();
    },
    [refresh],
  );

  return { seriesList, loading, createSeries, removeSeries, refresh };
}

export function useBattleSeriesDetail(seriesId: string | null) {
  const { address } = useAccount();
  const [series, setSeries] = useState<OffchainBattleSeries | null>(null);
  const [loading, setLoading] = useState(false);

  const reload = useCallback(() => {
    if (!seriesId) {
      setSeries(null);
      return;
    }
    setSeries(getSeries(seriesId));
  }, [seriesId]);

  useEffect(() => {
    reload();
    const handle = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.seriesId === seriesId || detail?.seriesId === undefined) reload();
    };
    window.addEventListener('battleSeriesUpdated', handle);
    window.addEventListener('battleSeriesDeleted', handle);
    window.addEventListener('battleGameUpdated', reload);
    return () => {
      window.removeEventListener('battleSeriesUpdated', handle);
      window.removeEventListener('battleSeriesDeleted', handle);
      window.removeEventListener('battleGameUpdated', reload);
    };
  }, [reload, seriesId]);

  // Get the game for a specific round
  const getRoundGame = useCallback(
    (roundNumber: number): OffchainBattleGame | null => {
      if (!series) return null;
      const round = series.rounds.find((r) => r.roundNumber === roundNumber);
      if (!round?.gameKey) return null;
      return getOffchainGame(round.gameKey);
    },
    [series],
  );

  // Get current active round number
  const currentRound = series
    ? series.rounds.find((r) => r.status === 'RECRUITING' || r.status === 'IN_PROGRESS')
        ?.roundNumber ?? series.totalRounds
    : 1;

  // Create next round's game
  const advanceToNextRound = useCallback(
    (completedRound: number, winningSide: boolean): void => {
      if (!series || !address) return;
      setLoading(true);
      try {
        // Mark current round as completed
        updateSeriesRound(series.seriesId, completedRound, {
          status: 'COMPLETED',
          winningSide,
        });

        const updatedSeries = getSeries(series.seriesId);
        if (!updatedSeries || updatedSeries.status === 'COMPLETED') {
          reload();
          return;
        }

        // Find next pending round
        const nextRound = updatedSeries.rounds.find((r) => r.status === 'PENDING');
        if (!nextRound) {
          reload();
          return;
        }

        // Create game for next round
        const nextGameKey = generateGameKey(address, Date.now());
        const roundPrompt = `[Series R${nextRound.roundNumber}/${updatedSeries.totalRounds}] ${updatedSeries.prompt}`;
        const executeAt =
          BigInt(updatedSeries.firstRoundExecuteAt) +
          BigInt(updatedSeries.roundInterval) * BigInt(nextRound.roundNumber - 1);

        const nextGame: OffchainBattleGame = {
          gameKey: nextGameKey,
          creator: updatedSeries.creator,
          prompt: roundPrompt,
          executeAt,
          betAmount: BigInt(updatedSeries.betAmount),
          responseFormat: updatedSeries.responseFormat,
          deadline: BigInt(Math.floor(Date.now() / 1000) + 3600),
          disputeWindow: BigInt(updatedSeries.disputeWindow),
          createdAt: Date.now(),
          status: 'RECRUITING',
          maxParticipants: updatedSeries.maxParticipants,
          participants: [],
        };

        saveOffchainGame(nextGame);
        updateSeriesRound(series.seriesId, nextRound.roundNumber, {
          gameKey: nextGameKey,
          status: 'RECRUITING',
        });

        // Update series status if needed
        if (updatedSeries.status === 'RECRUITING') {
          updatedSeries.status = 'IN_PROGRESS';
          saveSeries(updatedSeries);
        }

        reload();
      } catch (error) {
        console.error('Failed to advance round:', error);
      } finally {
        setLoading(false);
      }
    },
    [series, address, reload],
  );

  return {
    series,
    loading,
    currentRound,
    getRoundGame,
    advanceToNextRound,
    reload,
  };
}
