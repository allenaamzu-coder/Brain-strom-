import { useMemo, useState } from 'react';
import { ArrowRight, Check, Play, RotateCcw } from 'lucide-react';
import { GAMES, GAMES_BY_ID, HERO_ARTWORK_PATH } from './data/games';
import type {
  AppView,
  DailyRunSummary,
  Difficulty,
  GameId,
  SessionResult,
  StoredProgress,
} from './types/game';
import {
  computeStreak,
  createSessionId,
  difficultyLabel,
  formatDuration,
  getBestScoreForGame,
  getDailyLineup,
  getDateKey,
  hasCompletedDailyToday,
  loadProgress,
  saveProgress,
} from './utils/storage';
import { SafeArtwork } from './components/SafeArtwork';
import { GamePreviewVisual } from './components/GamePreviewVisual';
import { GameArena } from './components/GameArena';
import { ProgressView } from './components/ProgressView';
import { GuideView } from './components/GuideView';

interface ActiveDailyState {
  id: string;
  lineup: GameId[];
  stepIndex: number;
  collectedResults: SessionResult[];
}

export function App() {
  const [progress, setProgress] = useState<StoredProgress>(() => loadProgress());
  const [view, setView] = useState<AppView>('daily');
  const [activeGameId, setActiveGameId] = useState<GameId | null>(null);
  const [dailyRun, setDailyRun] = useState<ActiveDailyState | null>(null);
  const [dailyCompleteSummary, setDailyCompleteSummary] = useState<DailyRunSummary | null>(null);

  const todayKey = useMemo(() => getDateKey(), []);
  const dailyLineup = useMemo(() => getDailyLineup(todayKey), [todayKey]);
  const completedToday = useMemo(
    () => hasCompletedDailyToday(progress.dailyRuns),
    [progress.dailyRuns]
  );

  const streak = useMemo(() => computeStreak(progress.sessions), [progress.sessions]);
  const totalTimeSec = useMemo(
    () => progress.sessions.reduce((sum, s) => sum + s.durationSec, 0),
    [progress.sessions]
  );

  const updateProgress = (updater: (prev: StoredProgress) => StoredProgress) => {
    setProgress((prev) => {
      const next = updater(prev);
      saveProgress(next);
      return next;
    });
  };

  const handleDifficultyChange = (nextDifficulty: Difficulty) => {
    updateProgress((prev) => ({ ...prev, preferredDifficulty: nextDifficulty }));
  };

  const handleToggleSound = () => {
    updateProgress((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }));
  };

  const handleResetProgress = () => {
    const clean: StoredProgress = {
      sessions: [],
      dailyRuns: [],
      soundEnabled: progress.soundEnabled,
      preferredDifficulty: progress.preferredDifficulty,
    };
    setProgress(clean);
    saveProgress(clean);
  };

  const launchSingleGame = (id: GameId) => {
    setDailyRun(null);
    setDailyCompleteSummary(null);
    setActiveGameId(id);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const startDailyWorkout = () => {
    const runId = `daily-${createSessionId()}`;
    setDailyCompleteSummary(null);
    setDailyRun({
      id: runId,
      lineup: dailyLineup,
      stepIndex: 0,
      collectedResults: [],
    });
    setActiveGameId(dailyLineup[0]);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleSaveResult = (
    raw: Omit<SessionResult, 'id' | 'playedAt' | 'dailyRunId'>
  ): SessionResult => {
    const saved: SessionResult = {
      ...raw,
      id: createSessionId(),
      playedAt: new Date().toISOString(),
      dailyRunId: dailyRun?.id,
    };

    updateProgress((prev) => ({
      ...prev,
      sessions: [saved, ...prev.sessions],
    }));

    if (dailyRun) {
      setDailyRun((prev) =>
        prev
          ? {
              ...prev,
              collectedResults: [...prev.collectedResults, saved],
            }
          : null
      );
    }

    return saved;
  };

  const handleAdvanceDaily = () => {
    if (!dailyRun) return;
    const nextIdx = dailyRun.stepIndex + 1;
    if (nextIdx < dailyRun.lineup.length) {
      setDailyRun({ ...dailyRun, stepIndex: nextIdx });
      setActiveGameId(dailyRun.lineup[nextIdx]);
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    } else {
      const totalScore = dailyRun.collectedResults.reduce((sum, r) => sum + r.score, 0);
      const summary: DailyRunSummary = {
        id: dailyRun.id,
        dateKey: todayKey,
        difficulty: progress.preferredDifficulty,
        results: dailyRun.collectedResults,
        totalScore,
        completedAt: new Date().toISOString(),
      };
      updateProgress((prev) => ({
        ...prev,
        dailyRuns: [summary, ...prev.dailyRuns],
      }));
      setDailyRun(null);
      setActiveGameId(null);
      setDailyCompleteSummary(summary);
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  };

  const handleNavClick = (nextView: AppView) => {
    setActiveGameId(null);
    setDailyRun(null);
    setDailyCompleteSummary(null);
    setView(nextView);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const activeGame = activeGameId ? GAMES_BY_ID[activeGameId] : null;
  const bestDailyScore =
    progress.dailyRuns.length > 0
      ? Math.max(...progress.dailyRuns.map((r) => r.totalScore))
      : null;

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F5F7] text-[#14181F]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-[#F4F5F7]/95 backdrop-blur-sm border-b border-[#E2E5EA]">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 h-17 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => handleNavClick('daily')}
            className="font-display font-bold text-xl tracking-tight text-[#14181F] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2B50EC] rounded"
          >
            Mindfold
          </button>

          {/* Zone 2: 4 concise single-line navigation links */}
          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {(
              [
                ['daily', 'Daily'],
                ['games', 'Games'],
                ['progress', 'Progress'],
                ['guide', 'Guide'],
              ] as [AppView, string][]
            ).map(([id, label]) => {
              const isActive = !activeGame && !dailyCompleteSummary && view === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleNavClick(id)}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'text-[#14181F] border-[#2B50EC]'
                      : 'text-[#5A6472] border-transparent hover:text-[#14181F]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={startDailyWorkout}
              className="px-4 py-2 rounded-lg bg-[#2B50EC] hover:bg-[#2342C7] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2B50EC] focus-visible:ring-offset-2"
            >
              Start Daily
            </button>
          </div>
        </div>
      </header>

      {/* Active Game Arena */}
      {activeGame && (
        <GameArena
          key={`${activeGame.id}-${dailyRun ? dailyRun.stepIndex : 'solo'}`}
          game={activeGame}
          difficulty={progress.preferredDifficulty}
          onDifficultyChange={handleDifficultyChange}
          soundEnabled={progress.soundEnabled}
          onToggleSound={handleToggleSound}
          bestScore={getBestScoreForGame(progress.sessions, activeGame.id)}
          dailyRun={
            dailyRun
              ? {
                  stepIndex: dailyRun.stepIndex,
                  totalSteps: dailyRun.lineup.length,
                  onNextDailyGame: handleAdvanceDaily,
                  nextGameTitle:
                    dailyRun.stepIndex + 1 < dailyRun.lineup.length
                      ? GAMES_BY_ID[dailyRun.lineup[dailyRun.stepIndex + 1]].title
                      : undefined,
                }
              : undefined
          }
          onSaveResult={handleSaveResult}
          onExit={() => {
            setActiveGameId(null);
            setDailyRun(null);
          }}
        />
      )}

      {/* Daily Workout Complete Summary */}
      {!activeGame && dailyCompleteSummary && (
        <main className="flex-1 flex items-center justify-center px-5 py-16 arena-grid-bg">
          <div className="w-full max-w-lg bg-white border border-[#E2E5EA] rounded-2xl p-8 animate-soft-pop">
            <div className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-[#0D7A5F]/10 text-[#0D7A5F] mb-4">
              <Check className="w-5 h-5" strokeWidth={2.2} />
            </div>
            <div className="text-xs text-[#5A6472]">
              Daily workout complete · {difficultyLabel(dailyCompleteSummary.difficulty)}
            </div>
            <h1 className="font-display font-bold text-3xl sm:text-4xl text-[#14181F] mt-1 tabular-nums">
              {dailyCompleteSummary.totalScore} total points
            </h1>

            <div className="mt-6 divide-y divide-[#F0F2F5] border-t border-b border-[#E2E5EA]">
              {dailyCompleteSummary.results.map((r, i) => {
                const def = GAMES_BY_ID[r.gameId];
                return (
                  <div key={r.id} className="py-3.5 flex items-center justify-between text-sm">
                    <div>
                      <span className="font-mono text-xs text-[#5A6472] mr-2.5 tabular-nums">
                        0{i + 1}.
                      </span>
                      <span className="font-medium text-[#14181F]">{def.title}</span>
                      <span className="text-xs text-[#5A6472] ml-2 tabular-nums">
                        {r.accuracy}% accuracy
                      </span>
                    </div>
                    <div className="font-mono font-semibold text-[#14181F] tabular-nums">
                      {r.score}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-col sm:flex-row gap-3 mt-7">
              <button
                type="button"
                onClick={() => handleNavClick('progress')}
                className="flex-1 h-11 rounded-xl bg-[#2B50EC] hover:bg-[#2342C7] text-white text-sm font-medium transition-colors cursor-pointer"
              >
                View Progress
              </button>
              <button
                type="button"
                onClick={() => {
                  setDailyCompleteSummary(null);
                  setView('games');
                }}
                className="flex-1 h-11 rounded-xl bg-[#F4F5F7] hover:bg-[#EAECEF] text-[#14181F] text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Play Another Game
              </button>
            </div>
          </div>
        </main>
      )}

      {/* Primary Studio Views */}
      {!activeGame && !dailyCompleteSummary && (
        <main className="flex-1">
          {/* Mobile Section Navigation Strip */}
          <div className="md:hidden border-b border-[#E2E5EA] bg-white px-5 py-2.5 flex items-center gap-5 overflow-x-auto">
            {(
              [
                ['daily', 'Daily'],
                ['games', 'Games'],
                ['progress', 'Progress'],
                ['guide', 'Guide'],
              ] as [AppView, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => handleNavClick(id)}
                className={`text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  view === id ? 'text-[#2B50EC]' : 'text-[#5A6472]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {view === 'daily' && (
            <div className="max-w-[1200px] mx-auto px-5 sm:px-8 pt-10 pb-20">
              {/* Hero Split — items-stretch for balanced height */}
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
                <div className="lg:col-span-6 flex flex-col justify-between py-2">
                  <div>
                    <div className="text-xs font-medium text-[#5A6472] mb-3">
                      {new Date().toLocaleDateString(undefined, {
                        weekday: 'long',
                        month: 'long',
                        day: 'numeric',
                      })}{' '}
                      · 3 games · ~5 minutes
                    </div>
                    <h1
                      className="font-display font-bold tracking-tight text-[#14181F] leading-[1.06]"
                      style={{
                        fontSize: 'clamp(2.35rem, 4.2vw, 3.65rem)',
                        textWrap: 'balance',
                      }}
                    >
                      Train focus, memory, and logic every day.
                    </h1>
                    <p className="text-[#5A6472] text-[16px] leading-relaxed mt-5 max-w-xl">
                      Five quiet, tactile exercises modeled on real cognitive tasks. Complete a
                      short daily set of three rotating games, track your accuracy, and build a
                      steady mental habit.
                    </p>
                  </div>

                  <div className="mt-8 flex flex-wrap items-center gap-4">
                    <button
                      type="button"
                      onClick={startDailyWorkout}
                      className="h-12 px-6 rounded-xl bg-[#2B50EC] hover:bg-[#2342C7] text-white text-sm font-medium inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2B50EC] focus-visible:ring-offset-2"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      {completedToday ? 'Replay Daily Workout' : 'Start Daily Workout'}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleNavClick('games')}
                      className="h-12 px-4 text-sm font-medium text-[#14181F] hover:text-[#2B50EC] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Browse all 5 games
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-6">
                  <div className="h-full min-h-[260px] rounded-2xl overflow-hidden border border-[#E2E5EA] bg-[#E8EBEF]">
                    <SafeArtwork
                      src={HERO_ARTWORK_PATH}
                      alt="Geometric folded paper forms, stone square tiles, and cobalt blue anodized blocks on a cool drafting mat"
                      fallbackId="hero"
                      className="w-full h-full lg:h-full object-cover"
                    />
                  </div>
                </div>
              </section>

              {/* Full-Width 4-Column Metric Strip */}
              <section className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[#E2E5EA] border border-[#E2E5EA] rounded-2xl overflow-hidden mt-10">
                <div className="bg-white px-6 py-5">
                  <div className="text-xs text-[#5A6472]">Current streak</div>
                  <div className="font-mono font-semibold text-xl text-[#14181F] tabular-nums mt-1">
                    {streak} {streak === 1 ? 'day' : 'days'}
                  </div>
                </div>
                <div className="bg-white px-6 py-5">
                  <div className="text-xs text-[#5A6472]">Sessions played</div>
                  <div className="font-mono font-semibold text-xl text-[#14181F] tabular-nums mt-1">
                    {progress.sessions.length}
                  </div>
                </div>
                <div className="bg-white px-6 py-5">
                  <div className="text-xs text-[#5A6472]">Best daily score</div>
                  <div className="font-mono font-semibold text-xl text-[#14181F] tabular-nums mt-1">
                    {bestDailyScore !== null ? bestDailyScore : '—'}
                  </div>
                </div>
                <div className="bg-white px-6 py-5">
                  <div className="text-xs text-[#5A6472]">Total practice</div>
                  <div className="font-mono font-semibold text-xl text-[#14181F] tabular-nums mt-1">
                    {formatDuration(totalTimeSec)}
                  </div>
                </div>
              </section>

              {/* Today's 3-Game Lineup */}
              <section className="mt-14">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
                  <div>
                    <h2 className="font-display font-bold text-2xl tracking-tight text-[#14181F]">
                      Today’s lineup
                    </h2>
                    <p className="text-sm text-[#5A6472] mt-1">
                      {completedToday
                        ? `Completed today with ${completedToday.totalScore} points — replay any game below.`
                        : 'Three balanced rounds selected for memory, reasoning, and speed.'}
                    </p>
                  </div>

                  {/* Interactive Difficulty Segmented Control */}
                  <div
                    className="inline-flex items-center p-1 bg-[#E8EBEF] rounded-lg shrink-0 self-start sm:self-auto"
                    role="group"
                    aria-label="Workout difficulty"
                  >
                    {(['easy', 'standard', 'hard'] as Difficulty[]).map((level) => (
                      <button
                        key={level}
                        type="button"
                        onClick={() => handleDifficultyChange(level)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                          progress.preferredDifficulty === level
                            ? 'bg-white text-[#14181F] shadow-sm'
                            : 'text-[#5A6472] hover:text-[#14181F]'
                        }`}
                      >
                        {difficultyLabel(level)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {dailyLineup.map((id, idx) => {
                    const game = GAMES_BY_ID[id];
                    const best = getBestScoreForGame(progress.sessions, id);
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => launchSingleGame(id)}
                        className="group text-left bg-white border border-[#E2E5EA] hover:border-[#2B50EC] rounded-2xl overflow-hidden transition-colors flex flex-col cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2B50EC]"
                      >
                        <div className="overflow-hidden border-b border-[#E2E5EA]">
                          <GamePreviewVisual
                            gameId={game.id}
                            artworkPath={game.artworkPath}
                            artworkAlt={game.artworkAlt}
                            className="w-full aspect-[4/3] group-hover:scale-[1.02] transition-transform duration-300"
                          />
                        </div>
                        <div className="p-5 flex-1 flex flex-col justify-between">
                          <div>
                            <div className="text-xs text-[#5A6472]">
                              0{idx + 1}. {game.skillLabel} · {game.durationLabel}
                            </div>
                            <h3 className="font-display font-semibold text-xl text-[#14181F] mt-1">
                              {game.title}
                            </h3>
                            <p className="text-sm text-[#5A6472] mt-2 leading-relaxed">
                              {game.shortDesc}
                            </p>
                          </div>
                          <div className="flex items-center justify-between mt-5 pt-3.5 border-t border-[#F0F2F5] text-xs">
                            <span className="font-mono text-[#5A6472] tabular-nums">
                              {best !== null ? `Best ${best}` : 'Not played yet'}
                            </span>
                            <span className="inline-flex items-center gap-1 font-medium text-[#2B50EC]">
                              Play
                              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {view === 'games' && (
            <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-12 animate-soft-pop">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-[#E2E5EA]">
                <div>
                  <h1 className="font-display font-bold text-3xl sm:text-4xl tracking-tight text-[#14181F]">
                    All games
                  </h1>
                  <p className="text-[#5A6472] text-[15px] mt-2">
                    Pick any exercise for focused practice or start the full 3-game daily run.
                  </p>
                </div>

                <div className="inline-flex items-center p-1 bg-[#E8EBEF] rounded-lg shrink-0 self-start sm:self-auto">
                  {(['easy', 'standard', 'hard'] as Difficulty[]).map((level) => (
                    <button
                      key={level}
                      type="button"
                      onClick={() => handleDifficultyChange(level)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        progress.preferredDifficulty === level
                          ? 'bg-white text-[#14181F] shadow-sm'
                          : 'text-[#5A6472] hover:text-[#14181F]'
                      }`}
                    >
                      {difficultyLabel(level)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-8">
                {GAMES.map((game) => {
                  const best = getBestScoreForGame(progress.sessions, game.id);
                  return (
                    <button
                      key={game.id}
                      type="button"
                      onClick={() => launchSingleGame(game.id)}
                      className="group text-left bg-white border border-[#E2E5EA] hover:border-[#2B50EC] rounded-2xl overflow-hidden transition-colors flex flex-col cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2B50EC]"
                    >
                      <div className="overflow-hidden border-b border-[#E2E5EA]">
                        <GamePreviewVisual
                          gameId={game.id}
                          artworkPath={game.artworkPath}
                          artworkAlt={game.artworkAlt}
                          className="w-full aspect-[4/3] group-hover:scale-[1.02] transition-transform duration-300"
                        />
                      </div>
                      <div className="p-5 flex-1 flex flex-col justify-between">
                        <div>
                          <div className="text-xs text-[#5A6472]">
                            {game.skillLabel} · {game.durationLabel}
                          </div>
                          <h2 className="font-display font-semibold text-xl text-[#14181F] mt-1">
                            {game.title}
                          </h2>
                          <p className="text-sm text-[#5A6472] mt-2 leading-relaxed">
                            {game.shortDesc}
                          </p>
                        </div>
                        <div className="flex items-center justify-between mt-5 pt-3.5 border-t border-[#F0F2F5] text-xs">
                          <span className="font-mono text-[#5A6472] tabular-nums">
                            {best !== null ? `Best ${best}` : game.controlsHint}
                          </span>
                          <span className="inline-flex items-center gap-1 font-medium text-[#2B50EC]">
                            Play
                            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {view === 'progress' && (
            <ProgressView
              progress={progress}
              onPlayGame={launchSingleGame}
              onResetProgress={handleResetProgress}
            />
          )}

          {view === 'guide' && <GuideView />}
        </main>
      )}

      {/* Quiet Editorial Footer */}
      {!activeGame && (
        <footer className="border-t border-[#E2E5EA] bg-white">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#5A6472]">
            <span>Mindfold · Daily cognitive training studio</span>
            <div className="flex items-center gap-5">
              <button
                type="button"
                onClick={handleToggleSound}
                className="hover:text-[#14181F] transition-colors cursor-pointer"
              >
                Sound: {progress.soundEnabled ? 'On' : 'Off'}
              </button>
              <button
                type="button"
                onClick={() => handleNavClick('guide')}
                className="hover:text-[#14181F] transition-colors cursor-pointer"
              >
                Guide
              </button>
            </div>
          </div>
        </footer>
      )}
    </div>
  );
}

export default App;
