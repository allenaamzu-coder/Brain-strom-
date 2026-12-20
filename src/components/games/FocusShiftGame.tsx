import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react';
import type { Difficulty, GameComponentProps } from '../../types/game';
import { soundFx } from '../../utils/audio';

interface ColorChoice {
  name: string;
  hex: string;
}

const COLORS: ColorChoice[] = [
  { name: 'Blue', hex: '#2B50EC' },
  { name: 'Red', hex: '#BE123C' },
  { name: 'Green', hex: '#0D7A5F' },
  { name: 'Amber', hex: '#B45309' },
];

type Trial =
  | {
      kind: 'stroop';
      word: string;
      ink: ColorChoice;
      isMatch: boolean;
    }
  | {
      kind: 'flanker';
      arrows: ('L' | 'R')[];
      centerDir: 'L' | 'R';
    };

function buildTrial(difficulty: Difficulty, index: number): Trial {
  const flankerRatio = difficulty === 'hard' ? 0.5 : 0.35;
  const useFlanker = index > 1 && Math.random() < flankerRatio;

  if (useFlanker) {
    const centerDir: 'L' | 'R' = Math.random() < 0.5 ? 'L' : 'R';
    const incongruentChance = difficulty === 'easy' ? 0.45 : difficulty === 'standard' ? 0.65 : 0.8;
    const outerDir: 'L' | 'R' =
      Math.random() < incongruentChance ? (centerDir === 'L' ? 'R' : 'L') : centerDir;
    return {
      kind: 'flanker',
      arrows: [outerDir, outerDir, centerDir, outerDir, outerDir],
      centerDir,
    };
  }

  const wordChoice = COLORS[Math.floor(Math.random() * COLORS.length)];
  const shouldMatch = Math.random() < 0.5;
  let inkChoice = wordChoice;
  if (!shouldMatch) {
    const others = COLORS.filter((c) => c.name !== wordChoice.name);
    inkChoice = others[Math.floor(Math.random() * others.length)];
  }
  return {
    kind: 'stroop',
    word: wordChoice.name,
    ink: inkChoice,
    isMatch: shouldMatch,
  };
}

export function FocusShiftGame({
  difficulty,
  soundEnabled,
  isPaused,
  onComplete,
}: GameComponentProps) {
  const roundSeconds = difficulty === 'easy' ? 50 : 60;
  const startTimeRef = useRef<number>(Date.now());
  const trialStartRef = useRef<number>(Date.now());
  const reactionsRef = useRef<number[]>([]);
  const finishedRef = useRef(false);

  const [timeLeft, setTimeLeft] = useState(roundSeconds);
  const [trialIndex, setTrialIndex] = useState(0);
  const [trial, setTrial] = useState<Trial>(() => buildTrial(difficulty, 0));
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [feedback, setFeedback] = useState<'ok' | 'err' | null>(null);

  const scoreRef = useRef(0);
  const bestStreakRef = useRef(0);
  const correctRef = useRef(0);
  const totalRef = useRef(0);

  useEffect(() => {
    scoreRef.current = score;
    bestStreakRef.current = bestStreak;
    correctRef.current = correctCount;
    totalRef.current = totalCount;
  }, [score, bestStreak, correctCount, totalCount]);

  const finishGame = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const avgMs =
      reactionsRef.current.length > 0
        ? Math.round(
            reactionsRef.current.reduce((a, b) => a + b, 0) / reactionsRef.current.length
          )
        : undefined;
    const accuracy =
      totalRef.current > 0 ? Math.round((correctRef.current / totalRef.current) * 100) : 0;
    const durationSec = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
    soundFx.complete(soundEnabled);
    onComplete({
      gameId: 'focus-shift',
      difficulty,
      score: scoreRef.current,
      accuracy,
      bestStreak: bestStreakRef.current,
      levelReached: Math.max(1, Math.floor(correctRef.current / 5) + 1),
      avgReactionMs: avgMs,
      durationSec,
    });
  }, [difficulty, onComplete, soundEnabled]);

  useEffect(() => {
    if (isPaused || finishedRef.current) return;
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          finishGame();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [finishGame, isPaused]);

  const submitAnswer = useCallback(
    (side: 'left' | 'right') => {
      if (isPaused || finishedRef.current || feedback !== null) return;

      const rt = Math.max(80, Date.now() - trialStartRef.current);
      const isCorrect =
        trial.kind === 'stroop'
          ? side === 'right'
            ? trial.isMatch
            : !trial.isMatch
          : side === 'left'
            ? trial.centerDir === 'L'
            : trial.centerDir === 'R';

      const nextTotal = totalCount + 1;
      setTotalCount(nextTotal);

      if (isCorrect) {
        reactionsRef.current.push(rt);
        const speedBonus = rt < 750 ? 35 : rt < 1100 ? 20 : 10;
        const nextStreak = streak + 1;
        const nextBest = Math.max(bestStreak, nextStreak);
        const pts = 40 + speedBonus + Math.min(nextStreak * 8, 80);

        setScore((s) => s + pts);
        setStreak(nextStreak);
        setBestStreak(nextBest);
        setCorrectCount((c) => c + 1);
        setFeedback('ok');
        soundFx.correct(soundEnabled);
      } else {
        setStreak(0);
        setFeedback('err');
        soundFx.wrong(soundEnabled);
      }

      window.setTimeout(() => {
        const nextIdx = trialIndex + 1;
        setTrialIndex(nextIdx);
        setTrial(buildTrial(difficulty, nextIdx));
        setFeedback(null);
        trialStartRef.current = Date.now();
      }, 170);
    },
    [bestStreak, difficulty, feedback, isPaused, soundEnabled, streak, totalCount, trial, trialIndex]
  );

  // Keyboard bindings: A / ArrowLeft = Left, D / ArrowRight = Right
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isPaused || finishedRef.current) return;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A' || e.key === 'j' || e.key === 'J') {
        e.preventDefault();
        submitAnswer('left');
      } else if (
        e.key === 'ArrowRight' ||
        e.key === 'd' ||
        e.key === 'D' ||
        e.key === 'k' ||
        e.key === 'K'
      ) {
        e.preventDefault();
        submitAnswer('right');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isPaused, submitAnswer]);

  const timePct = (timeLeft / roundSeconds) * 100;

  return (
    <div className="flex flex-col items-center w-full max-w-xl mx-auto animate-soft-pop">
      {/* HUD */}
      <div className="w-full flex items-center justify-between gap-4 pb-5 mb-2 border-b border-[#E2E5EA]">
        <div className="flex items-center gap-6 text-sm">
          <div>
            <div className="text-xs text-[#5A6472]">Score</div>
            <div className="font-mono font-semibold text-[#14181F] tabular-nums">{score}</div>
          </div>
          <div>
            <div className="text-xs text-[#5A6472]">Streak</div>
            <div className="font-mono font-semibold text-[#14181F] tabular-nums">{streak}</div>
          </div>
          <div>
            <div className="text-xs text-[#5A6472]">Accuracy</div>
            <div className="font-mono font-semibold text-[#14181F] tabular-nums">
              {totalCount > 0 ? `${Math.round((correctCount / totalCount) * 100)}%` : '—'}
            </div>
          </div>
        </div>
        <div className="text-right">
          <div className="text-xs text-[#5A6472]">Time left</div>
          <div
            className={`font-mono font-semibold tabular-nums ${
              timeLeft <= 10 ? 'text-[#BE123C]' : 'text-[#14181F]'
            }`}
          >
            {timeLeft}s
          </div>
        </div>
      </div>

      {/* Smooth time progress rail */}
      <div className="w-full h-1 bg-[#E2E5EA] rounded-full overflow-hidden mb-8">
        <div
          className={`h-full transition-[width] duration-300 ${
            timeLeft <= 10 ? 'bg-[#BE123C]' : 'bg-[#2B50EC]'
          }`}
          style={{ width: `${timePct}%` }}
        />
      </div>

      {/* Active Stimulus Card */}
      <div
        className={`w-full min-h-[240px] bg-white border rounded-2xl p-8 flex flex-col items-center justify-center transition-colors duration-150 ${
          feedback === 'ok'
            ? 'border-[#0D7A5F] bg-[#0D7A5F]/[0.03]'
            : feedback === 'err'
              ? 'border-[#BE123C] bg-[#BE123C]/[0.03] animate-shake-subtle'
              : 'border-[#E2E5EA]'
        }`}
      >
        <div className="text-xs font-medium text-[#5A6472] mb-6 flex items-center gap-2">
          {trial.kind === 'stroop'
            ? 'Does the word match its ink color?'
            : 'Which way does the center arrow point?'}
        </div>

        {trial.kind === 'stroop' ? (
          <div className="flex flex-col items-center gap-3">
            <div
              className="font-display font-bold tracking-tight select-none"
              style={{
                fontSize: 'clamp(2.75rem, 6vw, 4rem)',
                color: trial.ink.hex,
              }}
            >
              {trial.word}
            </div>
            <div className="text-xs text-[#5A6472]">Ink color shown above</div>
          </div>
        ) : (
          <div className="flex items-center justify-center gap-2 sm:gap-4 select-none">
            {trial.arrows.map((dir, i) => {
              const isCenter = i === 2;
              return (
                <div
                  key={i}
                  className={`flex items-center justify-center rounded-xl border ${
                    isCenter
                      ? 'w-14 h-14 sm:w-16 sm:h-16 bg-[#2B50EC] border-[#2B50EC] text-white'
                      : 'w-11 h-11 sm:w-12 sm:h-12 bg-[#F4F5F7] border-[#E2E5EA] text-[#5A6472]'
                  }`}
                >
                  {dir === 'L' ? (
                    <ArrowLeft className={isCenter ? 'w-7 h-7' : 'w-5 h-5'} strokeWidth={2.2} />
                  ) : (
                    <ArrowRight className={isCenter ? 'w-7 h-7' : 'w-5 h-5'} strokeWidth={2.2} />
                  )}
                </div>
              );
            })}
          </div>
        )}

        <div className="h-5 mt-5 flex items-center justify-center">
          {feedback === 'ok' && (
            <span className="flex items-center gap-1 text-xs font-medium text-[#0D7A5F]">
              <Check className="w-3.5 h-3.5" /> Correct
            </span>
          )}
          {feedback === 'err' && (
            <span className="flex items-center gap-1 text-xs font-medium text-[#BE123C]">
              <X className="w-3.5 h-3.5" /> Missed
            </span>
          )}
        </div>
      </div>

      {/* Response Controls */}
      <div className="w-full grid grid-cols-2 gap-3 mt-5">
        <button
          type="button"
          disabled={isPaused}
          onClick={() => submitAnswer('left')}
          className="h-14 rounded-xl bg-white border border-[#D8DDE6] hover:border-[#14181F] hover:bg-[#FAFBFD] active:scale-[0.98] transition-all flex items-center justify-center gap-2 font-medium text-[#14181F] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2B50EC]"
        >
          {trial.kind === 'stroop' ? (
            <>
              <X className="w-4 h-4 text-[#BE123C]" />
              <span>Different</span>
            </>
          ) : (
            <>
              <ArrowLeft className="w-4 h-4 text-[#14181F]" />
              <span>Left</span>
            </>
          )}
          <span className="hidden sm:inline font-mono text-[11px] text-[#5A6472] ml-1">[← / A]</span>
        </button>

        <button
          type="button"
          disabled={isPaused}
          onClick={() => submitAnswer('right')}
          className="h-14 rounded-xl bg-white border border-[#D8DDE6] hover:border-[#2B50EC] hover:bg-[#2B50EC]/[0.04] active:scale-[0.98] transition-all flex items-center justify-center gap-2 font-medium text-[#14181F] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2B50EC]"
        >
          {trial.kind === 'stroop' ? (
            <>
              <Check className="w-4 h-4 text-[#0D7A5F]" />
              <span>Match</span>
            </>
          ) : (
            <>
              <span>Right</span>
              <ArrowRight className="w-4 h-4 text-[#14181F]" />
            </>
          )}
          <span className="hidden sm:inline font-mono text-[11px] text-[#5A6472] ml-1">[→ / D]</span>
        </button>
      </div>
    </div>
  );
}
