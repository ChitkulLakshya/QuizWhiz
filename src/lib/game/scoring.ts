import type { GameSettings, Participant, Question, RoundResult, Standing } from '@/types/quiz';

export const DEFAULT_SETTINGS: GameSettings = {
  speedBonus: true,
  streakBonus: true,
  lateJoin: true,
  autoAdvance: false,
};

export const DEFAULT_POINTS = 1000;
export const DEFAULT_TIME_LIMIT = 20;
/** Reading time before the answers unlock. */
export const LEAD_MS = 3000;
/** Allowance for network delay. Must match `graceMs` in firestore.rules. */
export const GRACE_MS = 1500;
const STREAK_STEP = 0.1;
const STREAK_CAP = 0.5;

export function resolveSettings(settings?: Partial<GameSettings>): GameSettings {
  return { ...DEFAULT_SETTINGS, ...settings };
}

type Scorable = Pick<Question, 'correctOptionIndex' | 'timeLimit' | 'points' | 'doublePoints'>;

/**
 * Score one answer. A correct answer is worth full points instantly, falling
 * to half at the buzzer. `streakBefore` is the number of consecutive correct
 * answers immediately before this one.
 */
export function scoreAnswer(
  question: Scorable,
  choice: number | undefined,
  responseMs: number,
  streakBefore: number,
  settings: GameSettings,
): RoundResult {
  if (choice === undefined || choice !== question.correctOptionIndex) {
    return { correct: false, points: 0, streakBonus: 0 };
  }
  const base = question.points * (question.doublePoints ? 2 : 1);
  const used = Math.min(1, Math.max(0, responseMs / (question.timeLimit * 1000)));
  const earned = settings.speedBonus ? base * (1 - used / 2) : base;
  const streakBonus = settings.streakBonus
    ? Math.round(question.points * Math.min(STREAK_CAP, streakBefore * STREAK_STEP))
    : 0;
  return { correct: true, points: Math.round(earned) + streakBonus, streakBonus };
}

/** Consecutive correct answers ending at (and including) `index`. */
export function streakAt(results: Record<string, RoundResult>, index: number): number {
  let streak = 0;
  for (let i = index; i >= 0 && results[String(i)]?.correct; i--) streak++;
  return streak;
}

export interface ScoredParticipant {
  id: string;
  results: Record<string, RoundResult>;
  totalScore: number;
  currentStreak: number;
  bestStreak: number;
  rank: number;
}

type RoundPlayer = Pick<Participant, 'id' | 'name' | 'avatar' | 'answers' | 'results' | 'bestStreak'> & {
  /** Milliseconds between answers opening and this player's answer. */
  responseMs: number;
};

/**
 * Score a whole round. Totals are rebuilt from `results`, so running this
 * twice for the same question (host refresh, double click) changes nothing.
 */
export function scoreRound(
  players: RoundPlayer[],
  question: Scorable,
  index: number,
  settings: GameSettings,
): { scored: ScoredParticipant[]; standings: Standing[] } {
  const scored = players.map((p) => {
    const previous = p.results ?? {};
    const round = scoreAnswer(
      question,
      p.answers?.[String(index)],
      p.responseMs,
      streakAt(previous, index - 1),
      settings,
    );
    const results = { ...previous, [String(index)]: round };
    const totalScore = Object.values(results).reduce((sum, r) => sum + r.points, 0);
    const currentStreak = streakAt(results, index);
    return {
      player: p,
      id: p.id,
      results,
      totalScore,
      currentStreak,
      bestStreak: Math.max(p.bestStreak ?? 0, currentStreak),
      rank: 0,
    };
  });

  scored.sort((a, b) => b.totalScore - a.totalScore || a.player.name.localeCompare(b.player.name));
  scored.forEach((s, i) => {
    // Equal scores share a rank.
    s.rank = i > 0 && scored[i - 1].totalScore === s.totalScore ? scored[i - 1].rank : i + 1;
  });

  const standings = scored.map(({ player, ...s }) => ({
    id: s.id,
    name: player.name,
    avatar: player.avatar ?? '',
    score: s.totalScore,
    rank: s.rank,
    gained: s.results[String(index)].points,
    correct: Object.values(s.results).filter((r) => r.correct).length,
  }));
  return { scored: scored.map(({ player: _player, ...s }) => s), standings };
}

export function countOptions(
  players: Pick<Participant, 'answers'>[],
  index: number,
  optionCount: number,
): number[] {
  const counts = new Array<number>(optionCount).fill(0);
  for (const p of players) {
    const choice = p.answers?.[String(index)];
    if (typeof choice === 'number' && choice >= 0 && choice < optionCount) counts[choice]++;
  }
  return counts;
}
