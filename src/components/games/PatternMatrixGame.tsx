import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Check, Lightbulb, X } from 'lucide-react';
import type { Difficulty, GameComponentProps } from '../../types/game';
import { soundFx } from '../../utils/audio';

type ShapeKind = 'circle' | 'square' | 'triangle' | 'diamond';
type FillKind = 'solid' | 'outline' | 'striped';

interface MatrixCell {
  shape: ShapeKind;
  fill: FillKind;
  rotation: number; // degrees
  dots: number; // 0..3 inner/companion marks or count
}

interface Puzzle {
  cells: MatrixCell[]; // length 9 (index 8 is hidden answer)
  options: MatrixCell[]; // length 4
  correctOptionIndex: number;
  hint: string;
  explanation: string;
}

const SHAPES: ShapeKind[] = ['circle', 'square', 'triangle', 'diamond'];
const FILLS: FillKind[] = ['solid', 'outline', 'striped'];

function cellsEqual(a: MatrixCell, b: MatrixCell): boolean {
  return (
    a.shape === b.shape &&
    a.fill === b.fill &&
    a.rotation % 360 === b.rotation % 360 &&
    a.dots === b.dots
  );
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function generatePuzzle(index: number, difficulty: Difficulty): Puzzle {
  // Rotate across 4 clean, mathematically verifiable Raven-style rule families
  const familyPool =
    difficulty === 'easy'
      ? [0, 1, 2]
      : difficulty === 'hard'
        ? [0, 1, 2, 3]
        : [0, 1, 2, 3];
  const family = familyPool[(index + Math.floor(Math.random() * 2)) % familyPool.length];

  const baseShapes = shuffle(SHAPES).slice(0, 3);
  const baseFills = shuffle(FILLS);
  const cells: MatrixCell[] = [];
  let hint = '';
  let explanation = '';

  if (family === 0) {
    // Latin square of shapes by row/col + dot count increments by column (1, 2, 3)
    const dotBase = Math.random() < 0.5 ? 1 : 0;
    const rotStep = difficulty === 'hard' ? 45 : 0;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        cells.push({
          shape: baseShapes[(r + c) % 3],
          fill: baseFills[r % 3],
          rotation: rotStep * c,
          dots: dotBase + c,
        });
      }
    }
    hint = 'Track the shape across each row and count how many dots appear left to right.';
    explanation = 'Shapes shift one step per row, fill matches the row, and dot count adds +1 per column.';
  } else if (family === 1) {
    // Rotation progression across rows + consistent shape per row + fill shift per col
    const shapePick = shuffle(['triangle', 'diamond', 'square'] as ShapeKind[])[0];
    const rowStep = difficulty === 'easy' ? 45 : 90;
    const startRot = Math.floor(Math.random() * 4) * 45;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        cells.push({
          shape: baseShapes[r],
          fill: baseFills[(r + c) % 3],
          rotation: (startRot + r * 45 + c * rowStep) % 360,
          dots: (c + 1) % 4,
        });
      }
    }
    // Keep shape crisp when rotating
    if (difficulty === 'easy') {
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          cells[r * 3 + c].shape = shapePick;
          cells[r * 3 + c].dots = r + 1;
        }
      }
    }
    hint = 'Look at how the rotation angle and fill style advance from left to right.';
    explanation = `Each column rotates by ${rowStep}° while shifting fill style across the row.`;
  } else if (family === 2) {
    // Row dot addition: col0 + col1 = col2 (sum stays visible with dots 1..3)
    const patterns: [number, number, number][] = [
      [1, 1, 2],
      [1, 2, 3],
      [2, 1, 3],
      [0, 2, 2],
      [0, 1, 1],
    ];
    const chosenRows = shuffle(patterns).slice(0, 3);
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        cells.push({
          shape: baseShapes[c],
          fill: baseFills[r],
          rotation: 0,
          dots: chosenRows[r][c],
        });
      }
    }
    hint = 'Compare the number of dots in the first two tiles with the third tile in each row.';
    explanation = 'Dot counts in column 1 and column 2 add up to column 3; shape follows each column.';
  } else {
    // Full dual Latin progression: shape by (r+c), fill by (r+2c), dots by ((r+c)%3)+1
    const baseRot = Math.random() < 0.5 ? 0 : 45;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        cells.push({
          shape: baseShapes[(r + c) % 3],
          fill: baseFills[(r + c * 2) % 3],
          rotation: (baseRot + c * 90) % 360,
          dots: ((r + c) % 3) + 1,
        });
      }
    }
    hint = 'Every row and every column contains each shape, fill style, and dot count once.';
    explanation = 'Each shape, fill style, and dot count appears exactly once per row and column.';
  }

  const answer = cells[8];

  // Build 3 plausible distractors that differ on 1 or 2 attributes
  const distractors: MatrixCell[] = [];
  const tryAdd = (cand: MatrixCell) => {
    if (cellsEqual(cand, answer)) return;
    if (distractors.some((d) => cellsEqual(d, cand))) return;
    distractors.push(cand);
  };

  // Mutate shape
  for (const s of shuffle(baseShapes)) {
    tryAdd({ ...answer, shape: s });
    if (distractors.length >= 1) break;
  }
  // Mutate dots
  const altDot = answer.dots >= 3 ? 1 : answer.dots + 1;
  tryAdd({ ...answer, dots: altDot });
  // Mutate fill
  for (const f of shuffle(baseFills)) {
    tryAdd({ ...answer, fill: f });
    if (distractors.length >= 3) break;
  }
  // Extra fallback mutations
  let guard = 0;
  while (distractors.length < 3 && guard < 20) {
    guard++;
    tryAdd({
      shape: SHAPES[Math.floor(Math.random() * SHAPES.length)],
      fill: FILLS[Math.floor(Math.random() * FILLS.length)],
      rotation: (answer.rotation + 90) % 360,
      dots: ((answer.dots + guard) % 3) + 1,
    });
  }

  const options = shuffle([answer, ...distractors.slice(0, 3)]);
  const correctOptionIndex = options.findIndex((o) => cellsEqual(o, answer));

  return { cells, options, correctOptionIndex, hint, explanation };
}

function MatrixGlyph({ cell, size = 58 }: { cell: MatrixCell; size?: number }) {
  const uid = useId();
  const isSolid = cell.fill === 'solid';
  const isStriped = cell.fill === 'striped';
  const strokeColor = '#14181F';
  const fillValue = isSolid ? '#2B50EC' : isStriped ? `url(#${uid})` : '#FFFFFF';
  const shapeStroke = isSolid ? '#2B50EC' : strokeColor;

  const dotPositions: [number, number][] =
    cell.dots === 1
      ? [[50, 86]]
      : cell.dots === 2
        ? [
            [40, 86],
            [60, 86],
          ]
        : cell.dots === 3
          ? [
              [34, 86],
              [50, 86],
              [66, 86],
            ]
          : [];

  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      {isStriped && (
        <defs>
          <pattern
            id={uid}
            width="10"
            height="10"
            patternTransform="rotate(45 0 0)"
            patternUnits="userSpaceOnUse"
          >
            <rect width="10" height="10" fill="#FFFFFF" />
            <line x1="0" y1="0" x2="0" y2="10" stroke="#2B50EC" strokeWidth="4" />
          </pattern>
        </defs>
      )}
      <g transform={`rotate(${cell.rotation} 50 42)`}>
        {cell.shape === 'circle' && (
          <circle cx="50" cy="42" r="24" fill={fillValue} stroke={shapeStroke} strokeWidth="4" />
        )}
        {cell.shape === 'square' && (
          <rect
            x="28"
            y="20"
            width="44"
            height="44"
            rx="4"
            fill={fillValue}
            stroke={shapeStroke}
            strokeWidth="4"
          />
        )}
        {cell.shape === 'triangle' && (
          <polygon
            points="50,15 76,63 24,63"
            fill={fillValue}
            stroke={shapeStroke}
            strokeWidth="4"
            strokeLinejoin="round"
          />
        )}
        {cell.shape === 'diamond' && (
          <polygon
            points="50,14 76,42 50,70 24,42"
            fill={fillValue}
            stroke={shapeStroke}
            strokeWidth="4"
            strokeLinejoin="round"
          />
        )}
      </g>
      {dotPositions.map(([cx, cy], idx) => (
        <circle key={idx} cx={cx} cy={cy} r="5" fill="#14181F" />
      ))}
    </svg>
  );
}

const TOTAL_PUZZLES = 8;

export function PatternMatrixGame({
  difficulty,
  soundEnabled,
  isPaused,
  onComplete,
}: GameComponentProps) {
  const startTimeRef = useRef<number>(Date.now());
  const finishedRef = useRef(false);

  const [puzzleIndex, setPuzzleIndex] = useState(0);
  const [puzzle, setPuzzle] = useState<Puzzle>(() => generatePuzzle(0, difficulty));
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  const finishGame = useCallback(
    (finalScore: number, finalCorrect: number, finalBestStreak: number) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      const durationSec = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
      const accuracy = Math.round((finalCorrect / TOTAL_PUZZLES) * 100);
      soundFx.complete(soundEnabled);
      onComplete({
        gameId: 'pattern-matrix',
        difficulty,
        score: finalScore,
        accuracy,
        bestStreak: finalBestStreak,
        levelReached: finalCorrect + 1,
        durationSec,
      });
    },
    [difficulty, onComplete, soundEnabled]
  );

  const handleSelect = useCallback(
    (optIdx: number) => {
      if (selectedIdx !== null || isPaused || finishedRef.current) return;
      setSelectedIdx(optIdx);
      const isOk = optIdx === puzzle.correctOptionIndex;

      if (isOk) {
        const nextStreak = streak + 1;
        const nextBest = Math.max(bestStreak, nextStreak);
        const hintPenalty = showHint ? 35 : 0;
        const pts = Math.max(60, 120 + nextStreak * 20 - hintPenalty);
        const nextScore = score + pts;
        const nextCorrect = correctCount + 1;

        setScore(nextScore);
        setStreak(nextStreak);
        setBestStreak(nextBest);
        setCorrectCount(nextCorrect);
        soundFx.correct(soundEnabled);

        window.setTimeout(() => {
          if (puzzleIndex + 1 >= TOTAL_PUZZLES) {
            finishGame(nextScore, nextCorrect, nextBest);
          } else {
            const nextIdx = puzzleIndex + 1;
            setPuzzleIndex(nextIdx);
            setPuzzle(generatePuzzle(nextIdx, difficulty));
            setSelectedIdx(null);
            setShowHint(false);
          }
        }, 1050);
      } else {
        setStreak(0);
        soundFx.wrong(soundEnabled);
        window.setTimeout(() => {
          if (puzzleIndex + 1 >= TOTAL_PUZZLES) {
            finishGame(score, correctCount, bestStreak);
          } else {
            const nextIdx = puzzleIndex + 1;
            setPuzzleIndex(nextIdx);
            setPuzzle(generatePuzzle(nextIdx, difficulty));
            setSelectedIdx(null);
            setShowHint(false);
          }
        }, 1350);
      }
    },
    [
      bestStreak,
      correctCount,
      difficulty,
      finishGame,
      isPaused,
      puzzle.correctOptionIndex,
      puzzleIndex,
      score,
      selectedIdx,
      showHint,
      soundEnabled,
      streak,
    ]
  );

  // Keyboard 1-4 selection
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isPaused || selectedIdx !== null || finishedRef.current) return;
      if (e.key === '1' || e.key === '2' || e.key === '3' || e.key === '4') {
        handleSelect(Number(e.key) - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSelect, isPaused, selectedIdx]);

  const answered = selectedIdx !== null;
  const answeredCorrectly = answered && selectedIdx === puzzle.correctOptionIndex;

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
            <div className="text-xs text-[#5A6472]">Puzzle</div>
            <div className="font-mono font-semibold text-[#14181F] tabular-nums">
              {puzzleIndex + 1} / {TOTAL_PUZZLES}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#5A6472]">Solved</div>
            <div className="font-mono font-semibold text-[#14181F] tabular-nums">
              {correctCount}
            </div>
          </div>
        </div>

        <button
          type="button"
          disabled={answered}
          onClick={() => setShowHint((h) => !h)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5A6472] hover:text-[#14181F] transition-colors cursor-pointer disabled:opacity-40"
        >
          <Lightbulb className="w-3.5 h-3.5" />
          {showHint ? 'Hide hint' : 'Hint'}
        </button>
      </div>

      {/* Hint text */}
      {showHint && !answered && (
        <div className="w-full mb-4 px-4 py-2.5 rounded-xl bg-white border border-[#E2E5EA] text-xs text-[#5A6472]">
          <span className="font-medium text-[#14181F]">Rule hint: </span>
          {puzzle.hint}
        </div>
      )}

      {/* 3x3 Matrix Grid */}
      <div className="w-full max-w-[330px] aspect-square grid grid-cols-3 grid-rows-3 gap-2.5 p-3 bg-white border border-[#E2E5EA] rounded-2xl">
        {puzzle.cells.map((cell, idx) => {
          const isMissing = idx === 8;
          return (
            <div
              key={idx}
              className={`rounded-xl border flex items-center justify-center ${
                isMissing
                  ? answered
                    ? answeredCorrectly
                      ? 'bg-[#0D7A5F]/[0.06] border-[#0D7A5F]'
                      : 'bg-[#2B50EC]/[0.06] border-[#2B50EC]'
                    : 'bg-[#F4F5F7] border-dashed border-[#9CA5B4]'
                  : 'bg-[#F4F5F7] border-[#E2E5EA]'
              }`}
            >
              {isMissing ? (
                answered ? (
                  <MatrixGlyph cell={cell} size={56} />
                ) : (
                  <span className="font-mono text-2xl font-semibold text-[#9CA5B4]">?</span>
                )
              ) : (
                <MatrixGlyph cell={cell} size={56} />
              )}
            </div>
          );
        })}
      </div>

      {/* Feedback explanation line */}
      <div className="min-h-[36px] flex items-center justify-center mt-4 text-center px-2">
        {answered ? (
          <div
            className={`text-xs font-medium flex items-center gap-1.5 ${
              answeredCorrectly ? 'text-[#0D7A5F]' : 'text-[#BE123C]'
            }`}
          >
            {answeredCorrectly ? (
              <Check className="w-4 h-4 shrink-0" />
            ) : (
              <X className="w-4 h-4 shrink-0" />
            )}
            <span>
              {answeredCorrectly ? 'Exact match. ' : 'Correct tile highlighted. '}
              <span className="text-[#5A6472] font-normal">{puzzle.explanation}</span>
            </span>
          </div>
        ) : (
          <span className="text-xs text-[#5A6472]">Choose the missing tile (keys 1–4)</span>
        )}
      </div>

      {/* 4 Answer Options */}
      <div className="w-full grid grid-cols-4 gap-2.5 mt-3">
        {puzzle.options.map((opt, idx) => {
          const isSelected = selectedIdx === idx;
          const isCorrect = idx === puzzle.correctOptionIndex;
          let classes =
            'bg-white border-[#D8DDE6] hover:border-[#2B50EC] hover:bg-[#2B50EC]/[0.03] cursor-pointer';
          if (answered) {
            if (isCorrect) {
              classes = 'bg-[#0D7A5F]/[0.08] border-[#0D7A5F]';
            } else if (isSelected && !isCorrect) {
              classes = 'bg-[#BE123C]/[0.08] border-[#BE123C]';
            } else {
              classes = 'bg-white border-[#E2E5EA] opacity-50';
            }
          }

          return (
            <button
              key={idx}
              type="button"
              disabled={answered || isPaused}
              onClick={() => handleSelect(idx)}
              aria-label={`Option ${idx + 1}`}
              className={`relative aspect-square rounded-xl border flex flex-col items-center justify-center transition-all active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2B50EC] ${classes}`}
            >
              <MatrixGlyph cell={opt} size={46} />
              <span className="absolute top-1.5 left-2 font-mono text-[10px] text-[#5A6472]">
                {idx + 1}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
