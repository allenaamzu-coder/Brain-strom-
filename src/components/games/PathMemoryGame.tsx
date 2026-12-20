import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Heart, RotateCcw, X } from 'lucide-react';
import type { Difficulty, GameComponentProps } from '../../types/game';
import { soundFx } from '../../utils/audio';

type Phase = 'WATCH' | 'INPUT' | 'FEEDBACK';

function getDifficultyConfig(difficulty: Difficulty) {
  if (difficulty === 'easy') {
    return { startGrid: 3, startLen: 3, flashMs: 560, gapMs: 260, allowReverseFromRound: 5 };
  }
  if (difficulty === 'hard') {
    return { startGrid: 4, startLen: 4, flashMs: 400, gapMs: 180, allowReverseFromRound: 2 };
  }
  return { startGrid: 3, startLen: 3, flashMs: 470, gapMs: 220, allowReverseFromRound: 3 };
}

function generateSequence(gridSize: number, length: number): number[] {
  const total = gridSize * gridSize;
  const seq: number[] = [];
  for (let i = 0; i < length; i++) {
    let candidate = Math.floor(Math.random() * total);
    // Avoid immediate duplicate back-to-back tiles for clearer visual rhythm
    if (i > 0 && total > 1) {
      let guard = 0;
      while (candidate === seq[i - 1] && guard < 8) {
        candidate = Math.floor(Math.random() * total);
        guard++;
      }
    }
    seq.push(candidate);
  }
  return seq;
}

export function PathMemoryGame({
  difficulty,
  soundEnabled,
  isPaused,
  onComplete,
}: GameComponentProps) {
  const cfg = getDifficultyConfig(difficulty);
  const startTimeRef = useRef<number>(Date.now());
  const timersRef = useRef<number[]>([]);

  const [round, setRound] = useState(1);
  const [lives, setLives] = useState(3);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [roundsWon, setRoundsWon] = useState(0);
  const [roundsTotal, setRoundsTotal] = useState(0);

  const [gridSize, setGridSize] = useState(cfg.startGrid);
  const [sequence, setSequence] = useState<number[]>(() =>
    generateSequence(cfg.startGrid, cfg.startLen)
  );
  const [isReverse, setIsReverse] = useState(false);
  const [phase, setPhase] = useState<Phase>('WATCH');
  const [activeTile, setActiveTile] = useState<number | null>(null);
  const [inputIndex, setInputIndex] = useState(0);
  const [tappedStatus, setTappedStatus] = useState<{ index: number; ok: boolean } | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string>('');
  const [showSeqOrder, setShowSeqOrder] = useState(false);
  const [hasFinished, setHasFinished] = useState(false);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
  }, []);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
  }, []);

  const playSequence = useCallback(
    (seq: number[]) => {
      clearTimers();
      setPhase('WATCH');
      setInputIndex(0);
      setActiveTile(null);
      setTappedStatus(null);
      setShowSeqOrder(false);
      setFeedbackMsg('');

      const initialDelay = 450;
      seq.forEach((tileIdx, step) => {
        const onAt = initialDelay + step * (cfg.flashMs + cfg.gapMs);
        const offAt = onAt + cfg.flashMs;

        schedule(() => {
          setActiveTile(tileIdx);
          soundFx.tileTone(tileIdx, soundEnabled);
        }, onAt);

        schedule(() => {
          setActiveTile(null);
        }, offAt);
      });

      const endAt = initialDelay + seq.length * (cfg.flashMs + cfg.gapMs) + 120;
      schedule(() => {
        setPhase('INPUT');
      }, endAt);
    },
    [cfg.flashMs, cfg.gapMs, clearTimers, schedule, soundEnabled]
  );

  // Trigger initial playback and subsequent round changes
  useEffect(() => {
    if (isPaused || hasFinished) {
      clearTimers();
      return;
    }
    if (phase === 'WATCH') {
      playSequence(sequence);
    }
    return () => clearTimers();
    // Only re-trigger when round/sequence/pause state changes deliberately
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round, sequence, isPaused, hasFinished]);

  const finishGame = useCallback(
    (finalScore: number, finalBestStreak: number, finalWon: number, finalTotal: number, level: number) => {
      if (hasFinished) return;
      setHasFinished(true);
      clearTimers();
      const durationSec = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
      const accuracy = finalTotal > 0 ? Math.round((finalWon / finalTotal) * 100) : 0;
      soundFx.complete(soundEnabled);
      onComplete({
        gameId: 'path-memory',
        difficulty,
        score: finalScore,
        accuracy,
        bestStreak: finalBestStreak,
        levelReached: level,
        durationSec,
      });
    },
    [clearTimers, difficulty, hasFinished, onComplete, soundEnabled]
  );

  const handleTilePress = (tileIdx: number) => {
    if (phase !== 'INPUT' || isPaused || hasFinished) return;

    const targetSeq = isReverse ? [...sequence].reverse() : sequence;
    const expected = targetSeq[inputIndex];

    if (tileIdx === expected) {
      soundFx.tileTone(tileIdx, soundEnabled);
      setTappedStatus({ index: tileIdx, ok: true });
      schedule(() => setTappedStatus(null), 170);

      const nextInput = inputIndex + 1;
      if (nextInput === targetSeq.length) {
        // Completed the round!
        const nextStreak = streak + 1;
        const nextBest = Math.max(bestStreak, nextStreak);
        const reverseBonus = isReverse ? 60 : 0;
        const pts = targetSeq.length * 35 + round * 15 + reverseBonus + nextStreak * 10;
        const nextScore = score + pts;
        const nextWon = roundsWon + 1;
        const nextTotal = roundsTotal + 1;

        setScore(nextScore);
        setStreak(nextStreak);
        setBestStreak(nextBest);
        setRoundsWon(nextWon);
        setRoundsTotal(nextTotal);
        setPhase('FEEDBACK');
        setFeedbackMsg(`+${pts} points`);
        soundFx.levelUp(soundEnabled);

        schedule(() => {
          const nextRound = round + 1;
          // Cap max total rounds cleanly at 10 for crisp session pacing
          if (nextRound > 10) {
            finishGame(nextScore, nextBest, nextWon, nextTotal, round);
            return;
          }
          let nextGrid = cfg.startGrid;
          if (difficulty === 'easy') {
            nextGrid = nextRound >= 6 ? 4 : 3;
          } else if (difficulty === 'standard') {
            nextGrid = nextRound >= 4 ? 4 : 3;
          } else {
            nextGrid = nextRound >= 5 ? 5 : 4;
          }
          const nextLen = Math.min(
            difficulty === 'easy' ? 7 : difficulty === 'standard' ? 9 : 11,
            cfg.startLen + Math.floor((nextRound - 1) * (difficulty === 'hard' ? 1 : 0.8))
          );
          const nextRev = nextRound >= cfg.allowReverseFromRound && nextRound % 3 === 0;

          setGridSize(nextGrid);
          setIsReverse(nextRev);
          setSequence(generateSequence(nextGrid, nextLen));
          setRound(nextRound);
          setPhase('WATCH');
        }, 720);
      } else {
        setInputIndex(nextInput);
      }
    } else {
      // Mistake
      soundFx.wrong(soundEnabled);
      setTappedStatus({ index: tileIdx, ok: false });
      setShowSeqOrder(true);
      const nextLives = lives - 1;
      const nextTotal = roundsTotal + 1;

      setLives(nextLives);
      setStreak(0);
      setRoundsTotal(nextTotal);
      setPhase('FEEDBACK');
      setFeedbackMsg(nextLives > 0 ? 'Sequence missed — retrying' : 'Out of lives');

      schedule(() => {
        if (nextLives <= 0) {
          finishGame(score, bestStreak, roundsWon, nextTotal, round);
        } else {
          // Replay a fresh sequence at the same round length
          const fresh = generateSequence(gridSize, sequence.length);
          setSequence(fresh);
          setPhase('WATCH');
        }
      }, 1100);
    }
  };

  const targetSeq = isReverse ? [...sequence].reverse() : sequence;
  const totalTiles = gridSize * gridSize;

  return (
    <div className="flex flex-col items-center w-full max-w-xl mx-auto animate-soft-pop">
      {/* Compact Game HUD */}
      <div className="w-full flex flex-wrap items-center justify-between gap-4 pb-5 mb-6 border-b border-[#E2E5EA]">
        <div className="flex items-center gap-5 text-sm">
          <div>
            <div className="text-xs text-[#5A6472]">Score</div>
            <div className="font-mono font-semibold text-[#14181F] tabular-nums">{score}</div>
          </div>
          <div>
            <div className="text-xs text-[#5A6472]">Round</div>
            <div className="font-mono font-semibold text-[#14181F] tabular-nums">{round} / 10</div>
          </div>
          <div>
            <div className="text-xs text-[#5A6472]">Length</div>
            <div className="font-mono font-semibold text-[#14181F] tabular-nums">
              {sequence.length} tiles
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5" aria-label={`${lives} lives remaining`}>
          {[0, 1, 2].map((i) => (
            <Heart
              key={i}
              className={`w-4 h-4 transition-colors ${
                i < lives ? 'fill-[#BE123C] text-[#BE123C]' : 'text-[#CBD1DB]'
              }`}
            />
          ))}
        </div>
      </div>

      {/* Clear Instruction Banner */}
      <div className="w-full flex items-center justify-between mb-5 px-1">
        <div className="flex items-center gap-2 text-sm font-medium text-[#14181F]">
          {phase === 'WATCH' && <span>Watch the sequence carefully</span>}
          {phase === 'INPUT' && (
            <span className="flex items-center gap-2">
              {isReverse && <RotateCcw className="w-4 h-4 text-[#B45309]" />}
              {isReverse ? 'Tap in reverse order' : 'Repeat the sequence'}
              <span className="font-mono text-xs text-[#5A6472] tabular-nums">
                ({inputIndex}/{targetSeq.length})
              </span>
            </span>
          )}
          {phase === 'FEEDBACK' && (
            <span
              className={`flex items-center gap-1.5 ${
                feedbackMsg.startsWith('+') ? 'text-[#0D7A5F]' : 'text-[#BE123C]'
              }`}
            >
              {feedbackMsg.startsWith('+') ? (
                <Check className="w-4 h-4" />
              ) : (
                <X className="w-4 h-4" />
              )}
              {feedbackMsg}
            </span>
          )}
        </div>
        {isReverse && (
          <span className="text-xs font-medium text-[#B45309]">Reverse round</span>
        )}
      </div>

      {/* Interactive Grid */}
      <div
        className={`w-full max-w-[380px] aspect-square p-4 bg-white border border-[#E2E5EA] rounded-2xl grid gap-2.5 select-none ${
          tappedStatus && !tappedStatus.ok ? 'animate-shake-subtle' : ''
        }`}
        style={{
          gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${gridSize}, minmax(0, 1fr))`,
        }}
      >
        {Array.from({ length: totalTiles }, (_, idx) => {
          const isLit = activeTile === idx;
          const isOkFlash = tappedStatus?.index === idx && tappedStatus.ok;
          const isErrFlash = tappedStatus?.index === idx && !tappedStatus.ok;
          const orderPosition = showSeqOrder ? targetSeq.indexOf(idx) : -1;

          let tileClasses =
            'bg-[#F4F5F7] border border-[#E2E5EA] hover:bg-[#EAECEF] text-[#14181F]';
          if (isLit) {
            tileClasses =
              'bg-[#2B50EC] border-[#2B50EC] text-white scale-[0.97] animate-tile-flash';
          } else if (isOkFlash) {
            tileClasses = 'bg-[#0D7A5F] border-[#0D7A5F] text-white scale-[0.96]';
          } else if (isErrFlash) {
            tileClasses = 'bg-[#BE123C] border-[#BE123C] text-white';
          } else if (phase === 'INPUT') {
            tileClasses =
              'bg-[#F4F5F7] border border-[#D8DDE6] hover:border-[#2B50EC] hover:bg-[#2B50EC]/6 text-[#14181F] cursor-pointer active:scale-[0.95]';
          }

          return (
            <button
              key={idx}
              type="button"
              disabled={phase !== 'INPUT' || isPaused}
              onClick={() => handleTilePress(idx)}
              aria-label={`Tile ${idx + 1}`}
              className={`rounded-xl transition-all duration-150 flex items-center justify-center font-mono text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2B50EC] focus-visible:ring-offset-2 ${tileClasses}`}
            >
              {orderPosition >= 0 ? orderPosition + 1 : null}
            </button>
          );
        })}
      </div>

      {/* Subtle Progress Step Dots */}
      <div className="flex items-center gap-2 mt-6">
        {targetSeq.map((_, i) => (
          <div
            key={i}
            className={`h-1.5 w-6 rounded-full transition-colors duration-150 ${
              phase === 'INPUT' && i < inputIndex
                ? 'bg-[#2B50EC]'
                : phase === 'FEEDBACK' && feedbackMsg.startsWith('+')
                  ? 'bg-[#0D7A5F]'
                  : 'bg-[#DDE1E8]'
            }`}
          />
        ))}
      </div>
    </div>
  );
}
