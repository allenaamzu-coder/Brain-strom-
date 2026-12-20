import type { GameDefinition, GameId } from '../types/game';

export const HERO_ARTWORK_PATH = '/src/assets/images/hero_mindfold_desk_1797782624906.jpg';

export const GAMES: GameDefinition[] = [
  {
    id: 'path-memory',
    title: 'Path Memory',
    skillLabel: 'Spatial Memory',
    shortDesc: 'Memorize and tap illuminated tile sequences as the grid expands and occasionally reverses.',
    longDesc:
      'Inspired by the Corsi block-tapping task, Path Memory strengthens visuospatial sketchpad capacity. Watch the tiles light up in order, hear their ascending notes, and tap them back cleanly.',
    durationLabel: '90s – 2 min',
    controlsHint: 'Click or tap tiles',
    artworkPath: '/src/assets/images/art_memory_tiles_1797782626527.jpg',
    artworkAlt: 'Minimalist ceramic 3x3 square tile grid with recessed cobalt blue tiles',
    howToPlay: [
      'Watch the cobalt tiles highlight one by one to form a sequence.',
      'Tap the exact same tiles in order once the board prompts your turn.',
      'On Reverse rounds, tap the sequence from last tile back to first.',
      'You have 3 lives. Advancing rounds expands the grid and sequence length.',
    ],
    cognitiveBenefit: 'Trains spatial working memory, sequential recall, and mental rehearsal.',
  },
  {
    id: 'focus-shift',
    title: 'Focus Shift',
    skillLabel: 'Attention & Control',
    shortDesc: 'Switch rapidly between ink color, word meaning, and arrow direction while resisting distractions.',
    longDesc:
      'Combines Stroop interference and flanker suppression tasks. Each card displays a clear rule header telling you whether to match the ink color or the word meaning—or pick the center arrow.',
    durationLabel: '60 sec',
    controlsHint: 'Keys A / D or ← / → or click',
    artworkPath: '/src/assets/images/art_focus_prism_1797782625955.jpg',
    artworkAlt: 'Precision optical glass cube with cobalt blue and deep teal bars',
    howToPlay: [
      'Read the top rule label carefully before answering—it shifts mid-round.',
      'In Color Match: judge whether the written color word matches its ink color.',
      'In Direction Match: tap the direction of the center arrow and ignore outer arrows.',
      'Answer fast and accurately to build your streak multiplier.',
    ],
    cognitiveBenefit: 'Builds inhibitory control, cognitive flexibility, and processing speed.',
  },
  {
    id: 'number-flow',
    title: 'Number Flow',
    skillLabel: 'Mental Math',
    shortDesc: 'Solve adaptive equations, missing values, and quick inequalities against a calm 60-second clock.',
    longDesc:
      'Exercises fluent mental arithmetic without paper. As your streak climbs, problems smoothly transition from clean two-digit sums to missing factors, chains, and fast mental estimates.',
    durationLabel: '60 sec',
    controlsHint: 'Number keys & Enter or numpad',
    howToPlay: [
      'Solve the equation shown on the board and submit using the keypad or keyboard.',
      'When you see a comparison (A vs B), pick whichever side has the larger value.',
      'Consecutive right answers raise the multiplier and gradually widen number ranges.',
      'Skip if stuck with the Skip button to keep your rhythm moving.',
    ],
    cognitiveBenefit: 'Strengthens numerical working memory, estimation, and arithmetic fluency.',
  },
  {
    id: 'pattern-matrix',
    title: 'Pattern Matrix',
    skillLabel: 'Logical Reasoning',
    shortDesc: 'Deduce the hidden visual rule in a 3×3 matrix of geometric shapes and complete the missing tile.',
    longDesc:
      'Modeled after classic progressive matrix puzzles. Each grid follows exact row and column laws—such as progressive rotation, dot addition, shape cycling, or fill inversion.',
    durationLabel: '8 puzzles',
    controlsHint: 'Click option or keys 1–4',
    artworkPath: '/src/assets/images/art_logic_geometry_1797782625902.jpg',
    artworkAlt: 'Geometric matte sphere, charcoal cylinder, cobalt cube, and glass prism on stone board',
    howToPlay: [
      'Scan both left-to-right (rows) and top-to-bottom (columns) for consistent changes.',
      'Check shape count, rotation angle, inner dot count, and fill style.',
      'Select the missing bottom-right tile from the four candidate options below.',
      'Use the Hint button if you want to reveal which property governs the puzzle.',
    ],
    cognitiveBenefit: 'Sharpens fluid intelligence, abstract rule induction, and visual synthesis.',
  },
  {
    id: 'echo-match',
    title: 'Echo Match',
    skillLabel: 'Working Memory',
    shortDesc: 'Track a flowing stream of geometric symbols and call out matches from 1, 2, or 3 steps back.',
    longDesc:
      'An approachable N-Back trainer designed to stretch active memory updating. Hold the last few symbols in mind as each new card arrives, and press Match whenever it repeats the card N turns ago.',
    durationLabel: '75 sec',
    controlsHint: 'Spacebar or Match button',
    howToPlay: [
      'A single symbol appears on screen every moment and joins your memory queue.',
      'Compare the current symbol with the one shown N steps earlier (1, 2, or 3 back).',
      'Tap Match (or press Space) when they are identical. Tap Pass if they differ.',
      'On Easy mode, a subtle step history ribbon shows the exact spacing for the first turns.',
    ],
    cognitiveBenefit: 'Challenges continuous memory updating and resistance to interference.',
  },
];

export const GAMES_BY_ID: Record<GameId, GameDefinition> = GAMES.reduce(
  (acc, game) => {
    acc[game.id] = game;
    return acc;
  },
  {} as Record<GameId, GameDefinition>
);
