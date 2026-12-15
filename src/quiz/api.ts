import type {
  CustomQuestion,
  QuizCreated,
  QuizJoined,
  QuizView,
  RoundCounts,
} from "../../amplify/quiz/types";
import { client, readStorage, writeStorage } from "../App.tsx";

// What this browser holds for one game: its player (if it joined) and the host key (if it
// started the game). Kept in localStorage so a refresh or a locked phone does not lose the seat.
export type Creds = {
  playerId?: string;
  token?: string;
  hostToken?: string;
};

const credsKey = (code: string) => `bir-quiz-${code}`;
// Also held in memory, so the game still works in a browser that blocks storage.
const held = new Map<string, Creds>();
export function loadCreds(code: string): Creds {
  const inMemory = held.get(code);
  if (inMemory) return inMemory;
  try {
    return JSON.parse(readStorage(credsKey(code)) ?? "{}") as Creds;
  } catch {
    return {};
  }
}
export function saveCreds(code: string, creds: Creds) {
  held.set(code, creds);
  writeStorage(credsKey(code), JSON.stringify(creds));
}

const NAME_KEY = "bir-quiz-name";
export const loadName = () => readStorage(NAME_KEY) ?? "";
export const saveName = (name: string) => writeStorage(NAME_KEY, name);

type Result = {
  data?: unknown;
  errors?: readonly { message: string }[];
};

// The quiz operations answer with JSON text. Depending on the client version it arrives as
// text or already parsed, so accept both.
function unwrap<T>({ data, errors }: Result): T {
  if (errors?.length) throw new Error(errors[0].message);
  let value = data;
  while (typeof value === "string") value = JSON.parse(value);
  if (value === null || value === undefined)
    throw new Error("Something went wrong. Try again.");
  return value as T;
}

export const errorText = (err: unknown) =>
  err instanceof Error && err.message
    ? err.message
    : "Something went wrong. Try again.";

export const loadInfo = async () =>
  unwrap<RoundCounts>(await client.queries.quizInfo());

export const loadState = async (code: string, creds: Creds) =>
  unwrap<QuizView>(
    await client.queries.quizState({
      code,
      playerId: creds.playerId,
      token: creds.token,
    }),
  );

export const createGame = async (
  rounds: RoundCounts,
  seconds: number,
  boardSeconds: number,
  playerName: string | null,
) =>
  unwrap<QuizCreated>(
    await client.mutations.quizCreate({
      ...rounds,
      seconds,
      boardSeconds,
      playerName,
    }),
  );

export const joinGame = async (code: string, name: string) =>
  unwrap<QuizJoined>(await client.mutations.quizJoin({ code, name }));

export const answerQuestion = async (
  code: string,
  creds: Creds,
  question: number,
  choice: number,
) =>
  unwrap<QuizView>(
    await client.mutations.quizAnswer({
      code,
      playerId: creds.playerId ?? "",
      token: creds.token ?? "",
      question,
      choice,
    }),
  );

export type HostAction = "next" | "reveal" | "end" | "kick";

export const hostAction = async (
  code: string,
  creds: Creds,
  action: HostAction,
  expect: number,
  target?: string,
) =>
  unwrap<QuizView>(
    await client.mutations.quizHost({
      code,
      hostToken: creds.hostToken ?? "",
      action,
      expect,
      target,
      playerId: creds.playerId,
      token: creds.token,
    }),
  );

// Lists the admin's own questions, or replaces them when a list is given.
export const adminQuestions = async (
  adminKey: string,
  questions?: CustomQuestion[],
) =>
  unwrap<{ questions: CustomQuestion[] }>(
    await client.mutations.quizAdmin({
      adminKey,
      questions: questions ? JSON.stringify(questions) : undefined,
    }),
  ).questions;
