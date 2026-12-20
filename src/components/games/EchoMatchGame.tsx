import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import type { Difficulty, GameComponentProps } from '../../types/game';
import { soundFx } from '../../utils/audio';

interface EchoSymbol {
  id: string;
  label: string;
  color: string;
  toneIndex: number;
}

const SYMBOLS: EchoSymbol[] = [
  { id: 'circle', label: 'Circle', color: '#2B50EC', toneIndex: 0 },
  { id: 'triangle', label: 'Triangle', color: '#0D7A5F', toneIndex: 2 },
  { id: 'square', label: 'Square', color: '#14181F', toneIndex: 4 },
  { id: 'diamond', label: 'Diamond', color: '#B45309', toneIndex: 5 },
  { id: 'cross', label: 'Cross', color: '#BE123C', toneIndex: 7 },
];

function SymbolGlyph({ symbol, size = 72 }: { symbol: EchoSymbol; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      {symbol.id === 'circle' && (
        <circle cx="50" cy="50" r="32" fill={symbol.color} />
      )}
      {symbol.id === 'triangle' && (
        <polygon points="50,14 86,80 14,80" fill={symbol.color} strokeLinejoin="round" />
      )}
      {symbol.id === 'square' && (
        <rect x="20" y="20" width="60" height="60" rx="8" fill={symbol.color} />
      )}
      {symbol.id === 'diamond' && (
        <polygon points="50,12 86,50 50,88 14,50" fill={symbol.color} strokeLinejoin="round" />
      )}
      {symbol.id === 'cross' && (
        <path
          d="M38 14 H62 V38 H86 V62 H62 V86 H38 V62 H14 V38 H38 Z"
          fill={symbol.color}
        />
      )}
    </svg>
  );
}

function generateStream(totalTurns: number, nBack: number): EchoSymbol[] {
  const stream: EchoSymbol[] = [];
  for (let i = 0; i < totalTurns; i++) {
    // Seed ~36% intentional matches after the warm-up steps
    if (i >= nBack && Math.random() < 0.36) {
      stream.push(stream[i - nBack]);
    } else {
      const avoid = i >= nBack ? stream[i - nBack].id : null;
      const candidates = SYMBOLS.filter((s) => s.id !== avoid);
      stream.push(candidates[Math.floor(Math.random() * candidates.length)]);
    }
  }
  return stream;
}

export function EchoMatchGame({
  difficulty,
  soundEnabled,
  isPaused,
  onComplete,
}: GameComponentProps) {
  const nBack = difficulty === 'easy' ? 1 : difficulty === 'hard' ? 3 : 2;
  const totalTurns = 22;
  const startTimeRef = useRef<number>(Date.now());
  const finishedRef = useRef(false);

  const [stream] = useState<EchoSymbol[]>(() => generateStream(totalTurns, nBack));
  const [turnIndex, setTurnIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [correctJudgments, setCorrectJudgments] = useState(0);
  const [totalJudgments, setTotalJudgments] = useState(0);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const canJudge = turnIndex >= nBack;
  const currentSymbol = stream[turnIndex];

  // Play a gentle note when each symbol enters
  useEffect(() => {
    if (isPaused || finishedRef.current) return;
    soundFx.tileTone(currentSymbol.toneIndex, soundEnabled);
  }, [currentSymbol.toneIndex, isPaused, soundEnabled, turnIndex]);

  const finishGame = useCallback(
    (finalScore: number, finalBestStreak: number, finalOk: number, finalTotal: number) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      const accuracy = finalTotal > 0 ? Math.round((finalOk / finalTotal) * 100) : 0;
      const durationSec = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
      soundFx.complete(soundEnabled);
      onComplete({
        gameId: 'echo-match',
        difficulty,
        score: finalScore,
        accuracy,
        bestStreak: finalBestStreak,
        levelReached: nBack,
        durationSec,
      });
    },
    [difficulty, nBack, onComplete, soundEnabled]
  );

  const advanceTurn = useCallback(
    (nextScore: number, nextBest: number, nextOk: number, nextTotal: number) => {
      if (turnIndex + 1 >= totalTurns) {
        finishGame(nextScore, nextBest, nextOk, nextTotal);
      } else {
        setTurnIndex((i) => i + 1);
        setFeedback(null);
      }
    },
    [finishGame, turnIndex]
  );

  const handleWarmupNext = useCallback(() => {
    if (canJudge || isPaused || finishedRef.current) return;
    soundFx.uiClick(soundEnabled);
    setTurnIndex((i) => i + 1);
  }, [canJudge, isPaused, soundEnabled]);

  const handleJudgment = useCallback(
    (playerClaimsMatch: boolean) => {
      if (!canJudge || isPaused || feedback !== null || finishedRef.current) return;
      const isActualMatch = stream[turnIndex].id === stream[turnIndex - nBack].id;
      const isCorrect = playerClaimsMatch === isActualMatch;

      const nextTotal = totalJudgments + 1;
      setTotalJudgments(nextTotal);

      if (isCorrect) {
        const nextStreak = streak + 1;
        const nextBest = Math.max(bestStreak, nextStreak);
        const pts = (isActualMatch ? 85 : 50) + Math.min(nextStreak * 10, 60);
        const nextScore = score + pts;
        const nextOk = correctJudgments + 1;

        setScore(nextScore);
        setStreak(nextStreak);
        setBestStreak(nextBest);
        setCorrectJudgments(nextOk);
        setFeedback({
          ok: true,
          text: isActualMatch ? `Matched ${nBack} back` : 'Confirmed different',
        });
        soundFx.correct(soundEnabled);

        window.setTimeout(() => advanceTurn(nextScore, nextBest, nextOk, nextTotal), 380);
      } else {
        setStreak(0);
        setFeedback({
          ok: false,
          text: isActualMatch
            ? `Missed — it matched ${stream[turnIndex - nBack].label}`
            : `Not a match (${nBack} back was ${stream[turnIndex - nBack].label})`,
        });
        soundFx.wrong(soundEnabled);

        window.setTimeout(() => advanceTurn(score, bestStreak, correctJudgments, nextTotal), 680);
      }
    },
    [
      advanceTurn,
      bestStreak,
      canJudge,
      correctJudgments,
      feedback,
      isPaused,
      nBack,
      score,
      soundEnabled,
      stream,
      streak,
      totalJudgments,
      turnIndex,
    ]
  );

  // Keyboard bindings: Space / Right / D = Match, Left / A = Different, Enter during warmup
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isPaused || finishedRef.current) return;
      if (!canJudge) {
        if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') {
          e.preventDefault();
          handleWarmupNext();
        }
        return;
      }
      if (e.key === ' ' || e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        handleJudgment(true);
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        handleJudgment(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canJudge, handleJudgment, handleWarmupNext, isPaused]);

  const showHelperRibbon = difficulty === 'easy' && turnIndex <= 6;
  const recentWindow = stream.slice(Math.max(0, turnIndex - nBack), turnIndex);

  return (
    <div className="flex flex-col items-center w-full max-w-lg mx-auto animate-soft-pop">
      {/* HUD */}
      <div className="w-full flex items-center justify-between gap-4 pb-5 mb-6 border-b border-[#E2E5EA]">
        <div className="flex items-center gap-6 text-sm">
          <div>
            <div className="text-xs text-[#5A6472]">Score</div>
            <div className="font-mono font-semibold text-[#14181F] tabular-nums">{score}</div>
          </div>
          <div>
            <div className="text-xs text-[#5A6472]">Step</div>
            <div className="font-mono font-semibold text-[#14181F] tabular-nums">
              {turnIndex + 1} / {totalTurns}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#5A6472]">Mode</div>
            <div className="font-mono font-semibold text-[#2B50EC] tabular-nums">
              {nBack}-back
            </div>
          </div>
        </div>
        <div className="text-right">
          <div className="text-xs text-[#5A6472]">Accuracy</div>
          <div className="font-mono font-semibold text-[#14181F] tabular-nums">
            {totalJudgments > 0
              ? `${Math.round((correctJudgments / totalJudgments) * 100)}%`
              : '—'}
          </div>
        </div>
      </div>

      {/* Prompt copy */}
      <div className="text-sm text-[#5A6472] mb-4 text-center">
        {!canJudge ? (
          <span>
            Remember this symbol — judging starts after <span className="font-mono text-[#14181F]">{nBack}</span>{' '}
            {nBack === 1 ? 'card' : 'cards'}
          </span>
        ) : (
          <span>
            Does this match the symbol from{' '}
            <span className="font-semibold text-[#14181F]">{nBack}</span>{' '}
            {nBack === 1 ? 'step' : 'steps'} ago?
          </span>
        )}
      </div>

      {/* Active Symbol Card */}
      <div
        key={turnIndex}
        className={`w-full max-w-[300px] aspect-square bg-white border rounded-2xl flex flex-col items-center justify-center gap-4 animate-soft-pop transition-colors ${
          feedback
            ? feedback.ok
              ? 'border-[#0D7A5F] bg-[#0D7A5F]/[0.03]'
              : 'border-[#BE123C] bg-[#BE123C]/[0.03] animate-shake-subtle'
            : 'border-[#E2E5EA]'
        }`}
      >
        <SymbolGlyph symbol={currentSymbol} size={88} />
        <div className="text-sm font-medium text-[#14181F]">{currentSymbol.label}</div>
      </div>

      {/* Optional Easy Mode Beginner Ribbon */}
      {showHelperRibbon && recentWindow.length > 0 && (
        <div className="flex items-center gap-2 mt-4 text-xs text-[#5A6472]">
          <span>Previous:</span>
          {recentWindow.map((sym, i) => (
            <span
              key={i}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white border border-[#E2E5EA]"
            >
              <SymbolGlyph symbol={sym} size={14} />
              <span>{sym.label}</span>
            </span>
          ))}
        </div>
      )}

      {/* Feedback strip */}
      <div className="h-6 mt-4 flex items-center justify-center text-xs font-medium">
        {feedback && (
          <span
            className={`flex items-center gap-1.5 ${
              feedback.ok ? 'text-[#0D7A5F]' : 'text-[#BE123C]'
            }`}
          >
            {feedback.ok ? <Check className="w-3.5 h-3.5" /> : <X className="w-3.5 h-3.5" />}
            {feedback.text}
          </span>
        )}
      </div>

      {/* Controls */}
      {!canJudge ? (
        <button
          type="button"
          onClick={handleWarmupNext}
          className="w-full max-w-[300px] h-13 mt-2 rounded-xl bg-[#2B50EC] hover:bg-[#2342C7] text-white font-medium text-sm transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2B50EC] focus-visible:ring-offset-2"
        >
          Remember & Continue
        </button>
      ) : (
        <div className="w-full max-w-[380px] grid grid-cols-2 gap-3 mt-2">
          <button
            type="button"
            disabled={isPaused || feedback !== null}
            onClick={() => handleJudgment(false)}
            className="h-14 rounded-xl bg-white border border-[#D8DDE6] hover:border-[#14181F] hover:bg-[#FAFBFD] active:scale-[0.98] transition-all flex items-center justify-center gap-2 font-medium text-sm text-[#14181F] cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2B50EC]"
          >
            <X className="w-4 h-4 text-[#BE123C]" />
            <span>Different</span>
            <span className="hidden sm:inline font-mono text-[11px] text-[#5A6472]">[A]</span>
          </button>

          <button
            type="button"
            disabled={isPaused || feedback !== null}
            onClick={() => handleJudgment(true)}
            className="h-14 rounded-xl bg-[#2B50EC] hover:bg-[#2342C7] active:scale-[0.98] transition-all flex items-center justify-center gap-2 font-medium text-sm text-white cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2B50EC] focus-visible:ring-offset-2"
          >
            <Check className="w-4 h-4" />
            <span>Match</span>
            <span className="hidden sm:inline font-mono text-[11px] text-white/75">[Space]</span>
          </button>
        </div>
      )}
    </div>
  );
}
