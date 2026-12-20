import { useState } from 'react';
import { ArrowRight, RotateCcw } from 'lucide-react';
import { GAMES, GAMES_BY_ID } from '../data/games';
import type { GameId, StoredProgress } from '../types/game';
import {
  computeStreak,
  difficultyLabel,
  formatDuration,
  getSkillStats,
} from '../utils/storage';

interface ProgressViewProps {
  progress: StoredProgress;
  onPlayGame: (id: GameId) => void;
  onResetProgress: () => void;
}

export function ProgressView({ progress, onPlayGame, onResetProgress }: ProgressViewProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  const streak = computeStreak(progress.sessions);
  const totalSessions = progress.sessions.length;
  const totalTimeSec = progress.sessions.reduce((sum, s) => sum + s.durationSec, 0);
  const bestDailyScore =
    progress.dailyRuns.length > 0
      ? Math.max(...progress.dailyRuns.map((r) => r.totalScore))
      : null;

  const avgAccuracy =
    totalSessions > 0
      ? Math.round(
          progress.sessions.reduce((sum, s) => sum + s.accuracy, 0) / totalSessions
        )
      : null;

  return (
    <div className="max-w-[1160px] mx-auto px-5 sm:px-8 py-12 animate-soft-pop">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-[#E2E5EA]">
        <div>
          <h1 className="font-display font-bold text-3xl sm:text-4xl tracking-tight text-[#14181F]">
            Progress
          </h1>
          <p className="text-[#5A6472] text-[15px] mt-2">
            Saved locally on this device. Every round updates your averages automatically.
          </p>
        </div>

        {totalSessions > 0 && (
          <div className="shrink-0">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5A6472] hover:text-[#BE123C] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset history
              </button>
            ) : (
              <div className="flex items-center gap-2 text-xs">
                <span className="text-[#BE123C] font-medium">Clear all scores?</span>
                <button
                  type="button"
                  onClick={() => {
                    onResetProgress();
                    setConfirmReset(false);
                  }}
                  className="px-2.5 py-1 rounded-md bg-[#BE123C] text-white font-medium cursor-pointer"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-2.5 py-1 rounded-md bg-white border border-[#E2E5EA] text-[#14181F] font-medium cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 4-column Summary Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[#E2E5EA] border border-[#E2E5EA] rounded-2xl overflow-hidden mt-8">
        <div className="bg-white p-6">
          <div className="text-xs text-[#5A6472]">Current streak</div>
          <div className="font-mono font-semibold text-2xl text-[#14181F] tabular-nums mt-1.5">
            {streak} {streak === 1 ? 'day' : 'days'}
          </div>
        </div>
        <div className="bg-white p-6">
          <div className="text-xs text-[#5A6472]">Sessions completed</div>
          <div className="font-mono font-semibold text-2xl text-[#14181F] tabular-nums mt-1.5">
            {totalSessions}
          </div>
        </div>
        <div className="bg-white p-6">
          <div className="text-xs text-[#5A6472]">Average accuracy</div>
          <div className="font-mono font-semibold text-2xl text-[#14181F] tabular-nums mt-1.5">
            {avgAccuracy !== null ? `${avgAccuracy}%` : '—'}
          </div>
        </div>
        <div className="bg-white p-6">
          <div className="text-xs text-[#5A6472]">
            {bestDailyScore !== null ? 'Best daily score' : 'Training time'}
          </div>
          <div className="font-mono font-semibold text-2xl text-[#14181F] tabular-nums mt-1.5">
            {bestDailyScore !== null ? bestDailyScore : formatDuration(totalTimeSec)}
          </div>
        </div>
      </div>

      {/* Per-Skill Breakdown */}
      <section className="mt-12">
        <h2 className="font-display font-semibold text-xl text-[#14181F] mb-5">
          Skill breakdown
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {GAMES.map((game) => {
            const stats = getSkillStats(progress.sessions, game.id);
            return (
              <div
                key={game.id}
                className="bg-white border border-[#E2E5EA] rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="text-xs text-[#5A6472]">{game.skillLabel}</div>
                    <h3 className="font-display font-semibold text-lg text-[#14181F] mt-0.5">
                      {game.title}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => onPlayGame(game.id)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#2B50EC] hover:underline cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Play
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {stats.count > 0 ? (
                  <div>
                    <div className="flex items-center justify-between text-xs text-[#5A6472] mb-2">
                      <span className="tabular-nums">Accuracy {stats.avgAccuracy}%</span>
                      <span className="font-mono text-[#14181F] tabular-nums">
                        Best {stats.bestScore}
                      </span>
                    </div>
                    <div className="w-full h-2 bg-[#F4F5F7] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#2B50EC] rounded-full transition-[width] duration-300"
                        style={{ width: `${Math.min(100, stats.avgAccuracy)}%` }}
                      />
                    </div>
                    <div className="mt-2.5 text-xs text-[#5A6472] tabular-nums">
                      {stats.count} {stats.count === 1 ? 'session' : 'sessions'}
                      {stats.avgReactionMs !== null ? ` · Avg ${stats.avgReactionMs}ms` : ''}
                    </div>
                  </div>
                ) : (
                  <div className="text-xs text-[#5A6472] pt-2 border-t border-[#F0F2F5]">
                    No sessions yet — play one round to record your baseline.
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Recent History Table */}
      <section className="mt-12">
        <h2 className="font-display font-semibold text-xl text-[#14181F] mb-5">
          Recent sessions
        </h2>
        {progress.sessions.length === 0 ? (
          <div className="bg-white border border-[#E2E5EA] rounded-2xl p-10 text-center">
            <p className="text-sm text-[#5A6472]">
              Your completed rounds will appear here with scores, accuracy, and speed.
            </p>
            <button
              type="button"
              onClick={() => onPlayGame('path-memory')}
              className="mt-4 px-5 py-2.5 rounded-xl bg-[#2B50EC] hover:bg-[#2342C7] text-white text-sm font-medium cursor-pointer"
            >
              Play Path Memory
            </button>
          </div>
        ) : (
          <div className="bg-white border border-[#E2E5EA] rounded-2xl overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[560px]">
              <thead>
                <tr className="border-b border-[#E2E5EA] text-xs font-medium text-[#5A6472]">
                  <th className="py-3.5 px-5">Game</th>
                  <th className="py-3.5 px-4">Difficulty</th>
                  <th className="py-3.5 px-4 text-right">Accuracy</th>
                  <th className="py-3.5 px-4 text-right">Score</th>
                  <th className="py-3.5 px-5 text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F2F5] text-sm">
                {progress.sessions.slice(0, 15).map((s) => {
                  const def = GAMES_BY_ID[s.gameId];
                  const dateLabel = new Date(s.playedAt).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                  });
                  return (
                    <tr key={s.id} className="hover:bg-[#FAFBFD] transition-colors">
                      <td className="py-3.5 px-5 font-medium text-[#14181F]">
                        {def ? def.title : s.gameId}
                      </td>
                      <td className="py-3.5 px-4 text-[#5A6472]">
                        {difficultyLabel(s.difficulty)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-[#14181F] tabular-nums">
                        {s.accuracy}%
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold text-[#14181F] tabular-nums">
                        {s.score}
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono text-xs text-[#5A6472] tabular-nums">
                        {dateLabel}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
