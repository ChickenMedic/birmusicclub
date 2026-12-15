// What the quiz Lambda sends to the browser. Shared by both (the site imports the types only).

// The four kinds of question a game can be built from.
export type QuizRound = 'xmas' | 'mix' | 'trivia' | 'custom';
export type RoundCounts = Record<QuizRound, number>;

// lobby: waiting for players. countdown: the next question is about to show. question: answers
// are open, for the full time. reveal: the right answer is showing. scores: the leaderboard is
// showing. final: the game is over.
export type QuizPhase = 'lobby' | 'countdown' | 'question' | 'reveal' | 'scores' | 'final';

export type QuizPlayerView = {
  id: string;
  name: string;
  // Points from the question being answered are left out until it is revealed.
  score: number;
  // Has answered the current question.
  answered: boolean;
  // Points won on the current question (already part of score). Only set once it is revealed.
  gained: number | null;
};

export type QuizQuestionView = {
  index: number;
  category: string;
  prompt: string;
  options: string[];
  // Server clock, in milliseconds: when the question shows, when answers close and the right
  // answer shows, when the leaderboard takes over, and when the game moves on by itself (null
  // when it waits for the host).
  startsAt: number;
  endsAt: number;
  scoresAt: number;
  nextAt: number | null;
  // A Spotify song to offer on the big screen. Held back until the reveal when it would give
  // the answer away.
  trackId: string | null;
  // Only once revealed: the right option, how many picked each one, and a line to read out.
  answer: number | null;
  counts: number[] | null;
  fact: string | null;
};

// One snapshot of a game. The browser asks for it about once a second.
export type QuizView = {
  code: string;
  // Server clock when this was made, so every screen can count down together.
  now: number;
  phase: QuizPhase;
  total: number;
  seconds: number;
  // Highest score first.
  players: QuizPlayerView[];
  question: QuizQuestionView | null;
  // The player asking, if they are one.
  me: { id: string; choice: number | null } | null;
};

export type QuizCreated = {
  code: string;
  hostToken: string;
  // Set when the host is also playing on the device that created the game.
  player: { playerId: string; token: string } | null;
  // Rounds that had to be left out, in words for the host.
  warnings: string[];
  view: QuizView;
};

export type QuizJoined = { playerId: string; token: string; view: QuizView };

// A question added on the admin page.
export type CustomQuestion = {
  prompt: string;
  // Two to four answers.
  options: string[];
  // Which of them is right.
  answer: number;
  fact?: string;
};

export const QUIZ_LIMITS = {
  name: 20,
  prompt: 200,
  option: 80,
  fact: 240,
  customQuestions: 100,
  questionsPerGame: 120,
  seconds: [10, 15, 20, 30, 45],
  // How long the leaderboard stays up after each question. 0: until the host moves on.
  boardSeconds: [5, 8, 12, 20, 0],
} as const;
