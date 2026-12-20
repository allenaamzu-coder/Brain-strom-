import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Delete, SkipForward, X } from 'lucide-react';
import type { Difficulty, GameComponentProps } from '../../types/game';
import { soundFx } from '../../utils/audio';

type MathProblem =
  | {
      kind: 'input';
      prompt: string;
      answer: number;
      label: string;
    }
  | {
      kind: 'compare';
      leftText: string;
      rightText: string;
      leftVal: number;
      rightVal: number;
      label: string;
    };

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function generateProblem(difficulty: Difficulty, level: number): MathProblem {
  const tier = difficulty === 'easy' ? Math.min(2, level) : difficulty === 'hard' ? level + 2 : level + 1;
  const roll = Math.random();

  // Comparison problem (~28% of prompts)
  if (roll < 0.28) {
    const a1 = randInt(4, 12 + tier * 5);
    const a2 = randInt(3, 12 + tier * 4);
    const b1 = randInt(4, 12 + tier * 5);
    let b2 = randInt(3, 12 + tier * 4);
    const op = Math.random() < 0.5 && tier >= 2 ? '×' : '+';
    const leftVal = op === '×' ? a1 * a2 : a1 + a2;
    let rightVal = op === '×' ? b1 * b2 : b1 + b2;
    if (leftVal === rightVal) {
      b2 += randInt(1, 3);
      rightVal = op === '×' ? b1 * b2 : b1 + b2;
    }
    return {
      kind: 'compare',
      leftText: `${a1} ${op} ${a2}`,
      rightText: `${b1} ${op} ${b2}`,
      leftVal,
      rightVal,
      label: 'Pick the larger value',
    };
  }

  // Missing operand (~25% on tier >= 2)
  if (roll < 0.53 && tier >= 2) {
    if (Math.random() < 0.5) {
      const a = randInt(3, 9 + Math.min(tier, 4));
      const ans = randInt(3, 12);
      return {
        kind: 'input',
        prompt: `${a} × ? = ${a * ans}`,
        answer: ans,
        label: 'Find the missing factor',
      };
    }
    const ans = randInt(6, 18 + tier * 6);
    const b = randInt(5, 16 + tier * 5);
    return {
      kind: 'input',
      prompt: `? + ${b} = ${ans + b}`,
      answer: ans,
      label: 'Find the missing number',
    };
  }

  // Standard arithmetic
  const opRoll = Math.random();
  if (opRoll < 0.4) {
    const a = randInt(6, 18 + tier * 10);
    const b = randInt(5, 15 + tier * 8);
    return {
      kind: 'input',
      prompt: `${a} + ${b}`,
      answer: a + b,
      label: 'Compute the sum',
    };
  }
  if (opRoll < 0.72) {
    const b = randInt(4, 15 + tier * 6);
    const ans = randInt(4, 22 + tier * 8);
    return {
      kind: 'input',
      prompt: `${ans + b} − ${b}`,
      answer: ans,
      label: 'Compute the difference',
    };
  }
  const a = randInt(3, Math.min(14, 6 + tier * 2));
  const b = randInt(3, Math.min(12, 6 + tier));
  return {
    kind: 'input',
    prompt: `${a} × ${b}`,
    answer: a * b,
    label: 'Compute the product',
  };
}

export function NumberFlowGame({
  difficulty,
  soundEnabled,
  isPaused,
  onComplete,
}: GameComponentProps) {
  const roundSeconds = 60;
  const startTimeRef = useRef<number>(Date.now());
  const problemStartRef = useRef<number>(Date.now());
  const reactionsRef = useRef<number[]>([]);
  const finishedRef = useRef(false);

  const [timeLeft, setTimeLeft] = useState(roundSeconds);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [inputVal, setInputVal] = useState('');
  const [feedback, setFeedback] = useState<'ok' | 'err' | null>(null);
  const [problem, setProblem] = useState<MathProblem>(() => generateProblem(difficulty, 1));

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
      gameId: 'number-flow',
      difficulty,
      score: scoreRef.current,
      accuracy,
      bestStreak: bestStreakRef.current,
      levelReached: Math.max(1, Math.floor(correctRef.current / 4) + 1),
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

  const advanceProblem = useCallback(
    (nextCorrectCount: number) => {
      const level = Math.floor(nextCorrectCount / 4) + 1;
      setInputVal('');
      setFeedback(null);
      setProblem(generateProblem(difficulty, level));
      problemStartRef.current = Date.now();
    },
    [difficulty]
  );

  const registerOutcome = useCallback(
    (ok: boolean) => {
      const nextTotal = totalCount + 1;
      setTotalCount(nextTotal);
      if (ok) {
        const rt = Math.max(120, Date.now() - problemStartRef.current);
        reactionsRef.current.push(rt);
        const nextStreak = streak + 1;
        const nextBest = Math.max(bestStreak, nextStreak);
        const nextCorrect = correctCount + 1;
        const pts = 50 + Math.min(nextStreak * 12, 84);
        setScore((s) => s + pts);
        setStreak(nextStreak);
        setBestStreak(nextBest);
        setCorrectCount(nextCorrect);
        setFeedback('ok');
        soundFx.correct(soundEnabled);
        window.setTimeout(() => advanceProblem(nextCorrect), 190);
      } else {
        setStreak(0);
        setFeedback('err');
        soundFx.wrong(soundEnabled);
        window.setTimeout(() => {
          setFeedback(null);
          setInputVal('');
        }, 280);
      }
    },
    [advanceProblem, bestStreak, correctCount, soundEnabled, streak, totalCount]
  );

  const handleDigit = useCallback(
    (digit: string) => {
      if (isPaused || finishedRef.current || problem.kind !== 'input' || feedback !== null) return;
      if (inputVal.length >= 4) return;
      const next = inputVal + digit;
      setInputVal(next);
      soundFx.uiClick(soundEnabled);
      // Instant auto-submit when exact match is typed
      if (Number(next) === problem.answer) {
        registerOutcome(true);
      }
    },
    [feedback, inputVal, isPaused, problem, registerOutcome, soundEnabled]
  );

  const handleBackspace = useCallback(() => {
    if (isPaused || problem.kind !== 'input') return;
    setInputVal((v) => v.slice(0, -1));
  }, [isPaused, problem.kind]);

  const handleSubmit = useCallback(() => {
    if (isPaused || finishedRef.current || problem.kind !== 'input' || inputVal === '') return;
    registerOutcome(Number(inputVal) === problem.answer);
  }, [inputVal, isPaused, problem, registerOutcome]);

  const handleCompare = useCallback(
    (side: 'left' | 'right') => {
      if (isPaused || finishedRef.current || problem.kind !== 'compare' || feedback !== null) return;
      const ok =
        side === 'left' ? problem.leftVal > problem.rightVal : problem.rightVal > problem.leftVal;
      registerOutcome(ok);
    },
    [feedback, isPaused, problem, registerOutcome]
  );

  const handleSkip = () => {
    if (isPaused || finishedRef.current || feedback !== null) return;
    setStreak(0);
    setTotalCount((t) => t + 1);
    advanceProblem(correctCount);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isPaused || finishedRef.current) return;
      if (problem.kind === 'compare') {
        if (e.key === 'ArrowLeft' || e.key === '1') {
          e.preventDefault();
          handleCompare('left');
        } else if (e.key === 'ArrowRight' || e.key === '2') {
          e.preventDefault();
          handleCompare('right');
        }
        return;
      }
      if (e.key >= '0' && e.key <= '9') {
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        handleBackspace();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        handleSubmit();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleBackspace, handleCompare, handleDigit, handleSubmit, isPaused, problem.kind]);

  const timePct = (timeLeft / roundSeconds) * 100;

  return (
    <div className="flex flex-col items-center w-full max-w-md mx-auto animate-soft-pop">
      {/* HUD */}
      <div className="w-full flex items-center justify-between gap-4 pb-5 mb-2 border-b border-[#E2E5EA]">
        <div className="flex items-center gap-6 text-sm">
          <div>
            <div className="text-xs text-[#5A6472]">Score</div>
            <div className="font-mono font-semibold text-[#14181F] tabular-nums">{score}</div>
          </div>
          <div>
            <div className="text-xs text-[#5A6472]">Solved</div>
            <div className="font-mono font-semibold text-[#14181F] tabular-nums">
              {correctCount}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#5A6472]">Streak</div>
            <div className="font-mono font-semibold text-[#14181F] tabular-nums">{streak}</div>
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

      <div className="w-full h-1 bg-[#E2E5EA] rounded-full overflow-hidden mb-6">
        <div
          className={`h-full transition-[width] duration-300 ${
            timeLeft <= 10 ? 'bg-[#BE123C]' : 'bg-[#2B50EC]'
          }`}
          style={{ width: `${timePct}%` }}
        />
      </div>

      {/* Problem Surface */}
      <div
        className={`w-full bg-white border rounded-2xl p-7 text-center transition-colors duration-150 ${
          feedback === 'ok'
            ? 'border-[#0D7A5F] bg-[#0D7A5F]/[0.03]'
            : feedback === 'err'
              ? 'border-[#BE123C] bg-[#BE123C]/[0.03] animate-shake-subtle'
              : 'border-[#E2E5EA]'
        }`}
      >
        <div className="flex items-center justify-between mb-5 text-xs text-[#5A6472]">
          <span>{problem.label}</span>
          <button
            type="button"
            onClick={handleSkip}
            className="inline-flex items-center gap-1 hover:text-[#14181F] transition-colors cursor-pointer"
          >
            <SkipForward className="w-3.5 h-3.5" />
            Skip
          </button>
        </div>

        {problem.kind === 'input' ? (
          <>
            <div className="font-mono font-semibold text-3xl sm:text-4xl text-[#14181F] tabular-nums tracking-tight my-3">
              {problem.prompt}
            </div>
            <div className="mt-5 h-12 max-w-[180px] mx-auto rounded-xl bg-[#F4F5F7] border border-[#D8DDE6] flex items-center justify-center font-mono text-2xl font-semibold text-[#2B50EC] tabular-nums">
              {inputVal || <span className="text-[#9CA5B4]">?</span>}
            </div>
          </>
        ) : (
          <div className="grid grid-cols-2 gap-3 my-4">
            <button
              type="button"
              disabled={isPaused}
              onClick={() => handleCompare('left')}
              className="h-24 rounded-xl bg-[#F4F5F7] border border-[#D8DDE6] hover:border-[#2B50EC] hover:bg-[#2B50EC]/[0.04] active:scale-[0.97] transition-all font-mono text-xl sm:text-2xl font-semibold text-[#14181F] tabular-nums cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2B50EC]"
            >
              {problem.leftText}
            </button>
            <button
              type="button"
              disabled={isPaused}
              onClick={() => handleCompare('right')}
              className="h-24 rounded-xl bg-[#F4F5F7] border border-[#D8DDE6] hover:border-[#2B50EC] hover:bg-[#2B50EC]/[0.04] active:scale-[0.97] transition-all font-mono text-xl sm:text-2xl font-semibold text-[#14181F] tabular-nums cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2B50EC]"
            >
              {problem.rightText}
            </button>
          </div>
        )}

        <div className="h-4 mt-3 flex items-center justify-center text-xs font-medium">
          {feedback === 'ok' && (
            <span className="text-[#0D7A5F] flex items-center gap-1">
              <Check className="w-3.5 h-3.5" /> Correct
            </span>
          )}
          {feedback === 'err' && (
            <span className="text-[#BE123C] flex items-center gap-1">
              <X className="w-3.5 h-3.5" /> Try again
            </span>
          )}
        </div>
      </div>

      {/* Tactile Numpad (shown on input equations) */}
      {problem.kind === 'input' && (
        <div className="w-full grid grid-cols-3 gap-2.5 mt-4">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              type="button"
              disabled={isPaused}
              onClick={() => handleDigit(digit)}
              className="h-12 rounded-xl bg-white border border-[#E2E5EA] hover:border-[#14181F]/40 hover:bg-[#FAFBFD] active:scale-[0.96] transition-all font-mono text-lg font-medium text-[#14181F] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2B50EC]"
            >
              {digit}
            </button>
          ))}
          <button
            type="button"
            disabled={isPaused}
            onClick={handleBackspace}
            aria-label="Delete digit"
            className="h-12 rounded-xl bg-white border border-[#E2E5EA] hover:border-[#14181F]/40 hover:bg-[#FAFBFD] active:scale-[0.96] transition-all flex items-center justify-center text-[#5A6472] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2B50EC]"
          >
            <Delete className="w-5 h-5" />
          </button>
          <button
            type="button"
            disabled={isPaused}
            onClick={() => handleDigit('0')}
            className="h-12 rounded-xl bg-white border border-[#E2E5EA] hover:border-[#14181F]/40 hover:bg-[#FAFBFD] active:scale-[0.96] transition-all font-mono text-lg font-medium text-[#14181F] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2B50EC]"
          >
            0
          </button>
          <button
            type="button"
            disabled={isPaused}
            onClick={handleSubmit}
            className="h-12 rounded-xl bg-[#2B50EC] hover:bg-[#2342C7] active:scale-[0.96] transition-all text-white text-sm font-medium cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2B50EC] focus-visible:ring-offset-2"
          >
            Enter
          </button>
        </div>
      )}

      {problem.kind === 'compare' && (
        <div className="mt-4 text-xs text-[#5A6472]">
          Click the larger side or press <span className="font-mono text-[#14181F]">←</span> /{' '}
          <span className="font-mono text-[#14181F]">→</span>
        </div>
      )}
    </div>
  );
}
