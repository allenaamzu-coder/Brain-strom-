export type GameId =
  | 'path-memory'
  | 'focus-shift'
  | 'number-flow'
  | 'pattern-matrix'
  | 'echo-match';

export type Difficulty = 'easy' | 'standard' | 'hard';

export type AppView = 'daily' | 'games' | 'progress' | 'guide';

export type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'ROUND_SUMMARY' | 'GAME_OVER';

export interface GameDefinition {
  id: GameId;
  title: string;
  skillLabel: string;
  shortDesc: string;
  longDesc: string;
  durationLabel: string;
  controlsHint: string;
  artworkPath?: string;
  artworkAlt?: string;
  howToPlay: string[];
  cognitiveBenefit: string;
}

export interface SessionResult {
  id: string;
  gameId: GameId;
  difficulty: Difficulty;
  score: number;
  accuracy: number; // 0-100
  bestStreak: number;
  levelReached: number;
  avgReactionMs?: number;
  durationSec: number;
  playedAt: string; // ISO date string
  dailyRunId?: string;
}

export interface DailyRunSummary {
  id: string;
  dateKey: string; // YYYY-MM-DD
  difficulty: Difficulty;
  results: SessionResult[];
  totalScore: number;
  completedAt: string;
}

export interface StoredProgress {
  sessions: SessionResult[];
  dailyRuns: DailyRunSummary[];
  soundEnabled: boolean;
  preferredDifficulty: Difficulty;
}

export interface GameComponentProps {
  difficulty: Difficulty;
  soundEnabled: boolean;
  isPaused: boolean;
  isDailyMode?: boolean;
  dailyStepLabel?: string;
  onComplete: (result: Omit<SessionResult, 'id' | 'playedAt' | 'dailyRunId'>) => void;
  onExit: () => void;
}
