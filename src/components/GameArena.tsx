import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  Difficulty,
  GameDefinition,
  GameState,
  SessionResult,
} from '../types/game';
import { difficultyLabel, formatDuration } from '../utils/storage';
import { PathMemoryGame } from './games/PathMemoryGame';
import { FocusShiftGame } from './games/FocusShiftGame';
import { NumberFlowGame } from './games/NumberFlowGame';
import { PatternMatrixGame } from './games/PatternMatrixGame';
import { EchoMatchGame } from './games/EchoMatchGame';

interface GameArenaProps {
  game: GameDefinition;
  difficulty: Difficulty;
  onDifficultyChange: (d: Difficulty) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  bestScore: number | null;
  dailyRun?: {
    stepIndex: number; // 0, 1, 2
    totalSteps: number;
    onNextDailyGame: () => void;
    nextGameTitle?: string;
  };
  onSaveResult: (result: Omit<SessionResult, 'id' | 'playedAt' | 'dailyRunId'>) => SessionResult;
  onExit: () => void;
}

export function GameArena({
  game,
  difficulty,
  onDifficultyChange,
  soundEnabled,
  onToggleSound,
  bestScore,
  dailyRun,
  onSaveResult,
  onExit,
}: GameArenaProps) {
  const [gameState, setGameState] = useState<GameState>(
    dailyRun && dailyRun.stepIndex > 0 ? 'TITLE_MENU' : 'TITLE_MENU'
  );
  const [runKey, setRunKey] = useState(0);
  const [lastResult, setLastResult] = useState<SessionResult | null>(null);
  const [isNewBest, setIsNewBest] = useState(false);

  const handleStart = () => {
    setLastResult(null);
    setIsNewBest(false);
    setRunKey((k) => k + 1);
    setGameState('PLAYING');
  };

  const handleComplete = (raw: Omit<SessionResult, 'id' | 'playedAt' | 'dailyRunId'>) => {
    const beatBest = bestScore === null ? raw.score > 0 : raw.score > bestScore;
    const saved = onSaveResult(raw);
    setLastResult(saved);
    setIsNewBest(beatBest);
    setGameState(dailyRun ? 'ROUND_SUMMARY' : 'GAME_OVER');
  };

  const renderActiveGame = () => {
    const sharedProps = {
      difficulty,
      soundEnabled,
      isPaused: gameState === 'PAUSED',
      isDailyMode: Boolean(dailyRun),
      dailyStepLabel: dailyRun ? `Round ${dailyRun.stepIndex + 1} of ${dailyRun.totalSteps}` : undefined,
      onComplete: handleComplete,
      onExit,
    };

    switch (game.id) {
      case 'path-memory':
        return <PathMemoryGame key={runKey} {...sharedProps} />;
      case 'focus-shift':
        return <FocusShiftGame key={runKey} {...sharedProps} />;
      case 'number-flow':
        return <NumberFlowGame key={runKey} {...sharedProps} />;
      case 'pattern-matrix':
        return <PatternMatrixGame key={runKey} {...sharedProps} />;
      case 'echo-match':
        return <EchoMatchGame key={runKey} {...sharedProps} />;
    }
  };

  return (
    <div className="min-h-[calc(100vh-69px)] arena-grid-bg flex flex-col">
      {/* Arena utility strip */}
      <div className="max-w-[1160px] w-full mx-auto px-5 sm:px-8 pt-6 pb-4 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#5A6472] hover:text-[#14181F] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to studio
        </button>

        <div className="flex items-center gap-3 text-xs text-[#5A6472]">
          {dailyRun && (
            <span className="font-mono text-[#2B50EC] font-medium tabular-nums">
              Daily {dailyRun.stepIndex + 1} / {dailyRun.totalSteps}
            </span>
          )}
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'Mute sound' : 'Enable sound'}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#E2E5EA] hover:border-[#14181F]/30 text-[#14181F] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5 text-[#5A6472]" />}
            <span className="hidden sm:inline">{soundEnabled ? 'Sound on' : 'Muted'}</span>
          </button>

          {gameState === 'PLAYING' && (
            <button
              type="button"
              onClick={() => setGameState('PAUSED')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#E2E5EA] hover:border-[#14181F]/30 text-[#14181F] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Pause className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Pause</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Centered Stage */}
      <main className="flex-1 flex flex-col items-center justify-center max-w-[1160px] w-full mx-auto px-5 sm:px-8 pb-16 pt-4">
        {gameState === 'TITLE_MENU' && (
          <div className="w-full max-w-xl bg-white border border-[#E2E5EA] rounded-2xl p-7 sm:p-9 animate-soft-pop">
            <div className="text-xs text-[#5A6472] mb-2">
              {game.skillLabel} · {game.durationLabel}
              {bestScore !== null ? ` · Best ${bestScore}` : ''}
            </div>
            <h1 className="font-display font-bold text-3xl sm:text-4xl tracking-tight text-[#14181F]">
              {game.title}
            </h1>
            <p className="text-[#5A6472] text-[15px] leading-relaxed mt-3">{game.longDesc}</p>

            {/* Rules breakdown */}
            <div className="mt-6 pt-6 border-t border-[#E2E5EA]">
              <h2 className="text-xs font-medium text-[#14181F] mb-3">How to play</h2>
              <ol className="space-y-2 text-sm text-[#5A6472]">
                {game.howToPlay.map((step, i) => (
                  <li key={i} className="flex items-start gap-3">
                    <span className="font-mono text-xs text-[#2B50EC] pt-0.5 tabular-nums">
                      0{i + 1}.
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>

            {/* Difficulty selector (interactive segmented control) */}
            <div className="mt-6 pt-6 border-t border-[#E2E5EA] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="text-xs font-medium text-[#14181F]">Difficulty</div>
                <div className="text-xs text-[#5A6472] mt-0.5">{game.controlsHint}</div>
              </div>
              <div className="inline-flex items-center p-1 bg-[#F4F5F7] rounded-lg shrink-0">
                {(['easy', 'standard', 'hard'] as Difficulty[]).map((level) => (
                  <button
                    key={level}
                    type="button"
                    onClick={() => onDifficultyChange(level)}
                    className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      difficulty === level
                        ? 'bg-white text-[#14181F] shadow-sm'
                        : 'text-[#5A6472] hover:text-[#14181F]'
                    }`}
                  >
                    {difficultyLabel(level)}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleStart}
              className="mt-7 w-full h-12 rounded-xl bg-[#2B50EC] hover:bg-[#2342C7] text-white font-medium text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2B50EC] focus-visible:ring-offset-2"
            >
              <Play className="w-4 h-4 fill-current" />
              Start Game
            </button>
          </div>
        )}

        {(gameState === 'PLAYING' || gameState === 'PAUSED') && (
          <div className="relative w-full">
            {renderActiveGame()}

            {gameState === 'PAUSED' && (
              <div className="absolute inset-0 bg-[#F4F5F7]/90 backdrop-blur-[2px] flex items-center justify-center rounded-2xl p-6 z-20">
                <div className="w-full max-w-xs bg-white border border-[#E2E5EA] rounded-2xl p-6 text-center animate-soft-pop">
                  <h2 className="font-display font-bold text-xl text-[#14181F]">Game paused</h2>
                  <p className="text-sm text-[#5A6472] mt-1.5">Take a breath and resume when ready.</p>
                  <div className="flex flex-col gap-2.5 mt-5">
                    <button
                      type="button"
                      onClick={() => setGameState('PLAYING')}
                      className="h-11 rounded-xl bg-[#2B50EC] hover:bg-[#2342C7] text-white text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      Resume
                    </button>
                    <button
                      type="button"
                      onClick={handleStart}
                      className="h-11 rounded-xl bg-[#F4F5F7] hover:bg-[#EAECEF] text-[#14181F] text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      Restart
                    </button>
                    <button
                      type="button"
                      onClick={onExit}
                      className="h-10 text-sm text-[#5A6472] hover:text-[#14181F] cursor-pointer"
                    >
                      Exit to studio
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {(gameState === 'GAME_OVER' || gameState === 'ROUND_SUMMARY') && lastResult && (
          <div className="w-full max-w-md bg-white border border-[#E2E5EA] rounded-2xl p-7 sm:p-8 text-center animate-soft-pop">
            <div className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-[#0D7A5F]/10 text-[#0D7A5F] mb-4">
              <Check className="w-5 h-5" strokeWidth={2.2} />
            </div>

            <div className="text-xs text-[#5A6472] mb-1">
              {game.title} · {difficultyLabel(lastResult.difficulty)}
              {isNewBest ? ' · New best' : ''}
            </div>
            <h2 className="font-display font-bold text-3xl text-[#14181F] tabular-nums">
              {lastResult.score} points
            </h2>

            <div className="grid grid-cols-3 gap-3 mt-7 pt-6 border-t border-[#E2E5EA]">
              <div>
                <div className="text-xs text-[#5A6472]">Accuracy</div>
                <div className="font-mono font-semibold text-lg text-[#14181F] tabular-nums mt-0.5">
                  {lastResult.accuracy}%
                </div>
              </div>
              <div>
                <div className="text-xs text-[#5A6472]">Best streak</div>
                <div className="font-mono font-semibold text-lg text-[#14181F] tabular-nums mt-0.5">
                  {lastResult.bestStreak}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#5A6472]">
                  {typeof lastResult.avgReactionMs === 'number' ? 'Avg speed' : 'Time'}
                </div>
                <div className="font-mono font-semibold text-lg text-[#14181F] tabular-nums mt-0.5">
                  {typeof lastResult.avgReactionMs === 'number'
                    ? `${lastResult.avgReactionMs}ms`
                    : formatDuration(lastResult.durationSec)}
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 mt-7">
              {dailyRun ? (
                <button
                  type="button"
                  onClick={dailyRun.onNextDailyGame}
                  className="h-12 rounded-xl bg-[#2B50EC] hover:bg-[#2342C7] text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <span>
                    {dailyRun.nextGameTitle
                      ? `Next: ${dailyRun.nextGameTitle}`
                      : 'Finish Daily Workout'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleStart}
                  className="h-12 rounded-xl bg-[#2B50EC] hover:bg-[#2342C7] text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  Play Again
                </button>
              )}

              {!dailyRun && (
                <button
                  type="button"
                  onClick={onExit}
                  className="h-11 rounded-xl bg-[#F4F5F7] hover:bg-[#EAECEF] text-[#14181F] text-sm font-medium transition-colors cursor-pointer"
                >
                  Back to games
                </button>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
