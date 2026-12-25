import type { Timestamp } from 'firebase/firestore';

export interface GameSettings {
  /** Faster correct answers earn more points. Off = accuracy only. */
  speedBonus: boolean;
  /** Extra points for consecutive correct answers. */
  streakBonus: boolean;
  /** Players may join after the first question has started. */
  lateJoin: boolean;
  /** Move on from the results screen without the host pressing "Next". */
  autoAdvance: boolean;
}

/** A question as players see it: never contains the correct answer. */
export interface LiveQuestion {
  index: number;
  questionText: string;
  options: string[];
  timeLimit: number;
  points: number;
  doublePoints: boolean;
}

/** Published by the host once a question has closed. */
export interface Reveal {
  index: number;
  correctOptionIndex: number;
  optionCounts: number[];
  explanation?: string;
}

export interface Standing {
  id: string;
  name: string;
  avatar: string;
  score: number;
  rank: number;
  /** Points gained on the last question. */
  gained: number;
  correct: number;
}

export interface Quiz {
  id: string;
  title: string;
  description?: string;
  createdBy: string;
  ownerId?: string;
  createdAt: number;
  status: 'draft' | 'lobby' | 'active' | 'completed';
  source?: 'manual' | 'ai' | 'api';
  code: string;
  currentQuestionIndex: number;
  questionCount?: number;
  participantCount?: number;
  settings?: Partial<GameSettings>;
  /** `closing` lasts only while the host scores the round. */
  phase?: 'question' | 'closing' | 'reveal';
  live?: LiveQuestion | null;
  /** Server time at which the current question was opened. */
  questionStartedAt?: Timestamp | null;
  /** Reading time before answers open, in milliseconds. */
  leadMs?: number;
  reveal?: Reveal | null;
  /** Top players, republished by the host after every question. */
  standings?: Standing[];
}

export interface Question {
  id: string;
  quizId: string;
  questionText: string;
  options: string[];
  correctOptionIndex: number;
  timeLimit: number;
  order: number;
  points: number;
  doublePoints?: boolean;
  explanation?: string;
}

export type NewQuestion = Omit<Question, 'id' | 'quizId'>;

export interface RoundResult {
  correct: boolean;
  points: number;
  streakBonus: number;
}

export interface Participant {
  id: string;
  quizId: string;
  name: string;
  avatar?: string;
  joinedAt: Timestamp | null;
  totalScore: number;
  currentStreak: number;
  bestStreak?: number;
  rank?: number;
  /** question index -> chosen option index */
  answers: Record<string, number>;
  /** question index -> server time of the answer */
  answeredAt?: Record<string, Timestamp>;
  /** question index -> scored result, written by the host only */
  results?: Record<string, RoundResult>;
}
