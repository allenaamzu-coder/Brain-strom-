import type {
  DailyRunSummary,
  Difficulty,
  GameId,
  SessionResult,
  StoredProgress,
} from '../types/game';

const STORAGE_KEY = 'mindfold_progress_v1';

const DEFAULT_PROGRESS: StoredProgress = {
  sessions: [],
  dailyRuns: [],
  soundEnabled: true,
  preferredDifficulty: 'standard',
};

export function getDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function loadProgress(): StoredProgress {
  if (typeof window === 'undefined') return DEFAULT_PROGRESS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<StoredProgress>;
    return {
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      dailyRuns: Array.isArray(parsed.dailyRuns) ? parsed.dailyRuns : [],
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      preferredDifficulty:
        parsed.preferredDifficulty === 'easy' ||
        parsed.preferredDifficulty === 'standard' ||
        parsed.preferredDifficulty === 'hard'
          ? parsed.preferredDifficulty
          : 'standard',
    };
  } catch {
    return DEFAULT_PROGRESS;
  }
}

export function saveProgress(progress: StoredProgress): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota issues safely
  }
}

export function createSessionId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function computeStreak(sessions: SessionResult[]): number {
  if (sessions.length === 0) return 0;
  const uniqueDays = Array.from(
    new Set(sessions.map((s) => getDateKey(new Date(s.playedAt))))
  ).sort((a, b) => (a < b ? 1 : -1));

  const today = getDateKey(new Date());
  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterday = getDateKey(yesterdayDate);

  if (uniqueDays[0] !== today && uniqueDays[0] !== yesterday) {
    return 0;
  }

  let streak = 1;
  const cursor = new Date(`${uniqueDays[0]}T12:00:00`);
  for (let i = 1; i < uniqueDays.length; i++) {
    cursor.setDate(cursor.getDate() - 1);
    const expected = getDateKey(cursor);
    if (uniqueDays[i] === expected) {
      streak += 1;
    } else {
      break;
    }
  }
  return streak;
}

export function getBestScoreForGame(sessions: SessionResult[], gameId: GameId): number | null {
  const matching = sessions.filter((s) => s.gameId === gameId);
  if (matching.length === 0) return null;
  return Math.max(...matching.map((s) => s.score));
}

export function getDailyLineup(dateKey: string = getDateKey()): GameId[] {
  // Deterministic 3-game rotation by day: 1 Memory/Working + 1 Focus/Logic + 1 Arithmetic/Speed
  let hash = 0;
  for (let i = 0; i < dateKey.length; i++) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) % 997;
  }
  const slotA: GameId[] = ['path-memory', 'echo-match'];
  const slotB: GameId[] = ['pattern-matrix', 'focus-shift'];
  const slotC: GameId[] = ['number-flow', 'focus-shift', 'path-memory'];

  const first = slotA[hash % slotA.length];
  const second = slotB[Math.floor(hash / 2) % slotB.length];
  const candidatesC = slotC.filter((id) => id !== first && id !== second);
  const third = candidatesC[Math.floor(hash / 3) % candidatesC.length];

  return [first, second, third];
}

export function hasCompletedDailyToday(dailyRuns: DailyRunSummary[]): DailyRunSummary | null {
  const today = getDateKey();
  const match = dailyRuns.find((r) => r.dateKey === today);
  return match ?? null;
}

export function getSkillStats(sessions: SessionResult[], gameId: GameId) {
  const filtered = sessions.filter((s) => s.gameId === gameId);
  if (filtered.length === 0) {
    return {
      count: 0,
      bestScore: 0,
      avgAccuracy: 0,
      avgReactionMs: null as number | null,
      lastPlayed: null as string | null,
    };
  }
  const bestScore = Math.max(...filtered.map((s) => s.score));
  const avgAccuracy = Math.round(
    filtered.reduce((sum, s) => sum + s.accuracy, 0) / filtered.length
  );
  const reactionSamples = filtered.filter((s) => typeof s.avgReactionMs === 'number');
  const avgReactionMs =
    reactionSamples.length > 0
      ? Math.round(
          reactionSamples.reduce((sum, s) => sum + (s.avgReactionMs ?? 0), 0) /
            reactionSamples.length
        )
      : null;

  return {
    count: filtered.length,
    bestScore,
    avgAccuracy,
    avgReactionMs,
    lastPlayed: filtered[0].playedAt,
  };
}

export function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const rem = seconds % 60;
  return rem > 0 ? `${mins}m ${rem}s` : `${mins}m`;
}

export function difficultyLabel(d: Difficulty): string {
  if (d === 'easy') return 'Easy';
  if (d === 'hard') return 'Hard';
  return 'Standard';
}
