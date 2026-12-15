import { randomBytes, randomInt } from 'node:crypto';
import { ConditionalCheckFailedException, DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  ScanCommand,
  UpdateCommand,
  type UpdateCommandInput,
} from '@aws-sdk/lib-dynamodb';
import { MASTER_PLAYLIST_ID, sameName } from '../../config';
import { readOptionalSecret, refreshSpotifyToken, spotifyFetch } from '../spotify';
import { clientIp, enforceRateLimit } from '../submit-playlist/handler';
import { scanActiveEntries, type SyncableEntry } from '../sync';
import { TRIVIA, type BankQuestion } from './trivia';
import {
  QUIZ_LIMITS,
  type CustomQuestion,
  type QuizCreated,
  type QuizJoined,
  type QuizPhase,
  type QuizView,
  type RoundCounts,
} from './types';

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}), { marshallOptions: { removeUndefinedValues: true } });

// Everything the quiz keeps lives in the rate-limit table (which doubles as a small key-value
// store): one row per game, one row for the admin's own questions, and one for the song names
// of the master playlist. Game rows carry expiresAt, so the table's TTL clears them away.
const roomKey = (code: string) => ({ pk: `quiz#room#${code}` });
const CUSTOM_KEY = { pk: 'quiz#custom' };
const TRACKS_KEY = { pk: 'quiz#tracks' };

const ROOM_LIFETIME_SEC = 12 * 3600;
// The pause between "next" and the question showing, so every screen has time to hear about it
// and they can all show it at the same moment.
const COUNTDOWN_MS = 4000;
// How long the right answer shows before the leaderboard takes over.
const ANSWER_MS = 6000;
// A right answer is worth this much, plus up to as much again for speed.
const BASE_POINTS = 500;
const SPEED_POINTS = 500;
const MAX_PLAYERS = 150;
const CREATES_PER_HOUR = 60;
const ADMIN_CALLS_PER_HOUR = 120;
// How long to trust the saved song names when they do not cover every song we want.
const TRACKS_RETRY_MS = 10 * 60_000;
// No vowels, so a code never spells a word.
const CODE_LETTERS = 'BCDFGHJKLMNPQRSTVWXZ';

type Question = {
  category: string;
  prompt: string;
  options: string[];
  answer: number;
  fact?: string;
  trackId?: string;
  // The song is the answer, so the player for it only shows once the answer is out.
  trackAtReveal?: boolean;
};
type Player = {
  name: string;
  token: string;
  score: number;
  // Keyed by question number.
  answers: Record<string, { choice: number; points: number }>;
};
type Room = {
  pk: string;
  expiresAt: number;
  code: string;
  hostToken: string;
  seconds: number;
  // How long the leaderboard shows before the game moves on by itself. 0: the host moves it on.
  boardSeconds: number;
  questions: Question[];
  // -1 in the lobby, then the question the game is on.
  current: number;
  // Milliseconds. The current question shows at startsAt and stops taking answers at endsAt.
  // Then the answer shows for ANSWER_MS, then the leaderboard. Nothing is written as those
  // moments pass: the phase simply follows the clock.
  startsAt: number;
  endsAt: number;
  finished: boolean;
  players: Record<string, Player>;
};

type Event = {
  fieldName?: string;
  info?: { fieldName?: string };
  arguments: Record<string, unknown>;
  request: { headers: Record<string, string | undefined> };
};
type Tables = { kv: string; songs: string; entries: string };

// One Lambda for every quiz operation, told apart by the field name. Each returns JSON text.
// Any Error thrown here reaches the browser as the GraphQL error message, so keep them readable.
export const handler = async (event: Event): Promise<string> => {
  const tables = {
    kv: process.env.RATE_LIMIT_TABLE_NAME,
    songs: process.env.CHRISTMAS_TABLE_NAME,
    entries: process.env.ENTRY_TABLE_NAME,
  };
  if (!tables.kv || !tables.songs || !tables.entries) throw new Error('Server misconfiguration: table names are not set.');
  return JSON.stringify(await route(event, tables as Tables));
};

async function route(event: Event, tables: Tables): Promise<unknown> {
  const args = event.arguments;
  const text = (key: string) => (typeof args[key] === 'string' ? (args[key] as string).trim() : '');
  const int = (key: string) => (Number.isInteger(args[key]) ? (args[key] as number) : -1);
  const ip = clientIp(event.request.headers);
  // Who is asking, so the answer can say what they picked.
  const asker = { playerId: text('playerId'), token: text('token') };

  // Amplify's custom-operation resolver puts the field name at the top level of the event;
  // a direct AppSync invocation puts it under info.
  switch (event.fieldName ?? event.info?.fieldName) {
    case 'quizInfo':
      return info(tables);
    case 'quizState':
      return viewOf(await settle(tables.kv, await loadRoom(tables.kv, text('code'))), asker);
    case 'quizCreate':
      await enforceRateLimit(tables.kv, `quiz#${ip}`, CREATES_PER_HOUR);
      return create(
        tables,
        { xmas: int('xmas'), mix: int('mix'), trivia: int('trivia'), custom: int('custom') },
        int('seconds'),
        int('boardSeconds'),
        text('playerName'),
      );
    case 'quizJoin':
      return join(tables.kv, text('code'), text('name'));
    case 'quizAnswer':
      return answer(tables.kv, text('code'), asker, int('question'), int('choice'));
    case 'quizHost':
      return host(tables.kv, text('code'), text('hostToken'), text('action'), int('expect'), text('target'), asker);
    case 'quizAdmin':
      await enforceRateLimit(tables.kv, `quiz-admin#${ip}`, ADMIN_CALLS_PER_HOUR);
      return admin(tables.kv, text('adminKey'), args.questions);
    default:
      throw new Error('Unknown operation.');
  }
}

// ---------- reading a game ----------

async function loadRoom(kv: string, rawCode: string): Promise<Room> {
  const code = rawCode.toUpperCase();
  const room = /^[A-Z]{4}$/.test(code)
    ? ((await ddb.send(new GetCommand({ TableName: kv, Key: roomKey(code), ConsistentRead: true }))).Item as Room | undefined)
    : undefined;
  // TTL deletes late, so an expired row can still be there.
  if (!room || room.expiresAt * 1000 < Date.now()) throw new Error('There is no game with that code. Check the code on the big screen.');
  return room;
}

// What a screen may know right now. The right answer and the points it earned stay out until
// the question's time is up.
function viewOf(room: Room, asker: { playerId: string; token: string }): QuizView {
  const now = Date.now();
  const question = room.finished ? undefined : room.questions[room.current];
  const phase: QuizPhase = room.finished
    ? 'final'
    : !question
      ? 'lobby'
      : now < room.startsAt
        ? 'countdown'
        : now < room.endsAt
          ? 'question'
          : now < room.endsAt + ANSWER_MS
            ? 'reveal'
            : 'scores';
  const revealed = phase === 'reveal' || phase === 'scores';
  const key = String(room.current);

  const players = Object.entries(room.players)
    .map(([id, p]) => {
      const given = question ? p.answers[key] : undefined;
      return {
        id,
        name: p.name,
        score: p.score - (given && !revealed ? given.points : 0),
        answered: !!given,
        gained: revealed ? (given?.points ?? 0) : null,
      };
    })
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));

  const me = room.players[asker.playerId]?.token === asker.token ? room.players[asker.playerId] : undefined;
  return {
    code: room.code,
    now,
    phase,
    total: room.questions.length,
    seconds: room.seconds,
    players,
    question: question
      ? {
          index: room.current,
          category: question.category,
          prompt: question.prompt,
          options: question.options,
          startsAt: room.startsAt,
          endsAt: room.endsAt,
          scoresAt: room.endsAt + ANSWER_MS,
          nextAt: boardMs(room) > 0 ? room.endsAt + ANSWER_MS + boardMs(room) : null,
          trackId: question.trackId && (revealed || !question.trackAtReveal) ? question.trackId : null,
          answer: revealed ? question.answer : null,
          counts: revealed
            ? question.options.map((_, i) => Object.values(room.players).filter((p) => p.answers[key]?.choice === i).length)
            : null,
          fact: revealed ? (question.fact ?? null) : null,
        }
      : null,
    me: me ? { id: asker.playerId, choice: question ? (me.answers[key]?.choice ?? null) : null } : null,
  };
}

// Games made before the leaderboard had a timer have no boardSeconds; they wait for the host.
const boardMs = (room: Room) => (room.boardSeconds ?? 0) * 1000;

// Every name in an expression is aliased: several of these are DynamoDB reserved words.
const NAMES = {
  '#players': 'players',
  '#answers': 'answers',
  '#score': 'score',
  '#current': 'current',
  '#startsAt': 'startsAt',
  '#endsAt': 'endsAt',
  '#finished': 'finished',
};
const pick = (...keys: Array<keyof typeof NAMES>) => Object.fromEntries(keys.map((k) => [k, NAMES[k]]));

// Runs a conditional update and hands back the game as it is afterwards. When the condition no
// longer holds (someone else got there first) the game is simply read again.
async function updateRoom(kv: string, room: Room, update: Omit<UpdateCommandInput, 'TableName' | 'Key'>): Promise<Room> {
  try {
    const result = await ddb.send(new UpdateCommand({ TableName: kv, Key: roomKey(room.code), ReturnValues: 'ALL_NEW', ...update }));
    return result.Attributes as Room;
  } catch (err) {
    if (err instanceof ConditionalCheckFailedException) return loadRoom(kv, room.code);
    throw err;
  }
}

// ---------- playing ----------

async function join(kv: string, code: string, rawName: string): Promise<QuizJoined> {
  const room = await loadRoom(kv, code);
  if (room.finished) throw new Error('That game has ended.');
  const name = cleanName(rawName);
  if (Object.values(room.players).some((p) => sameName(p.name, name))) {
    throw new Error(`Someone is already playing as ${name}. Add an initial or pick another name.`);
  }
  if (Object.keys(room.players).length >= MAX_PLAYERS) throw new Error('This game is full.');

  const playerId = randomBytes(6).toString('hex');
  const player = newPlayer(name);
  const joined = await updateRoom(kv, room, {
    UpdateExpression: 'SET #players.#p = :player',
    ConditionExpression: 'attribute_exists(pk)',
    ExpressionAttributeNames: { ...pick('#players'), '#p': playerId },
    ExpressionAttributeValues: { ':player': player },
  });
  return { playerId, token: player.token, view: viewOf(joined, { playerId, token: player.token }) };
}

const newPlayer = (name: string): Player => ({ name, token: randomBytes(16).toString('hex'), score: 0, answers: {} });

function cleanName(raw: string): string {
  const name = raw.replace(/\s+/g, ' ').trim();
  if (name.length < 1 || name.length > QUIZ_LIMITS.name) throw new Error(`Enter a name (up to ${QUIZ_LIMITS.name} characters).`);
  return name;
}

async function answer(
  kv: string,
  code: string,
  asker: { playerId: string; token: string },
  questionIndex: number,
  choice: number,
): Promise<QuizView> {
  let room = await loadRoom(kv, code);
  const player = room.players[asker.playerId];
  if (!player || player.token !== asker.token) throw new Error('You are not in this game any more. Join again.');

  const now = Date.now();
  const question = room.questions[room.current];
  const open = !room.finished && !!question && questionIndex === room.current && now >= room.startsAt && now < room.endsAt;
  // Too late, already answered or not an option: no error, the screen just shows where the game is.
  if (!open || player.answers[String(questionIndex)] || choice < 0 || choice >= question.options.length) return viewOf(room, asker);

  const timeLeft = Math.min(1, (room.endsAt - now) / (room.seconds * 1000));
  const points = choice === question.answer ? Math.round(BASE_POINTS + SPEED_POINTS * timeLeft) : 0;
  room = await updateRoom(kv, room, {
    UpdateExpression: 'SET #players.#p.#answers.#q = :answer, #players.#p.#score = #players.#p.#score + :points',
    // endsAt unchanged means the question was still open when this landed.
    ConditionExpression:
      '#current = :q AND #endsAt = :endsAt AND #finished = :no AND attribute_exists(#players.#p) AND attribute_not_exists(#players.#p.#answers.#q)',
    ExpressionAttributeNames: { ...pick('#players', '#answers', '#score', '#current', '#endsAt', '#finished'), '#p': asker.playerId, '#q': String(questionIndex) },
    ExpressionAttributeValues: { ':answer': { choice, points }, ':points': points, ':q': questionIndex, ':endsAt': room.endsAt, ':no': false },
  });

  // The question stays open for its full time even when everyone has answered.
  return viewOf(room, asker);
}

const closeQuestion = (kv: string, room: Room): Promise<Room> =>
  updateRoom(kv, room, {
    UpdateExpression: 'SET #endsAt = :now',
    ConditionExpression: '#current = :q AND #endsAt > :now AND #finished = :no',
    ExpressionAttributeNames: pick('#current', '#endsAt', '#finished'),
    ExpressionAttributeValues: { ':now': Date.now(), ':q': room.current, ':no': false },
  });

// ---------- hosting ----------

async function host(
  kv: string,
  code: string,
  hostToken: string,
  action: string,
  expect: number,
  target: string,
  asker: { playerId: string; token: string },
): Promise<QuizView> {
  let room = await loadRoom(kv, code);
  if (!hostToken || hostToken !== room.hostToken) throw new Error('Only the screen that started this game can run it.');
  const now = Date.now();
  const answering = room.current >= 0 && now < room.endsAt;

  switch (action) {
    // "expect" is the question the host's screen was showing. If the game has moved on since
    // (a double click, two host tabs) the request does nothing.
    case 'next':
      if (!room.finished && expect === room.current && !answering) room = await advance(kv, room);
      break;
    // Stop the clock on the question that is open.
    case 'reveal':
      if (!room.finished && expect === room.current && answering && now >= room.startsAt) room = await closeQuestion(kv, room);
      break;
    case 'end':
      if (!room.finished) room = await finish(kv, room);
      break;
    case 'kick':
      if (room.players[target]) {
        room = await updateRoom(kv, room, {
          UpdateExpression: 'REMOVE #players.#p',
          ExpressionAttributeNames: { ...pick('#players'), '#p': target },
        });
      }
      break;
    default:
      throw new Error('Unknown host action.');
  }
  return viewOf(room, asker);
}

// On to the next question, or to the final scores after the last one. Does nothing if the game
// has already moved on from the question this copy of it is on.
function advance(kv: string, room: Room): Promise<Room> {
  if (room.current + 1 >= room.questions.length) return finish(kv, room);
  const startsAt = Date.now() + COUNTDOWN_MS;
  return updateRoom(kv, room, {
    UpdateExpression: 'SET #current = :next, #startsAt = :startsAt, #endsAt = :endsAt',
    ConditionExpression: '#current = :expect AND #finished = :no',
    ExpressionAttributeNames: pick('#current', '#startsAt', '#endsAt', '#finished'),
    ExpressionAttributeValues: {
      ':next': room.current + 1,
      ':startsAt': startsAt,
      ':endsAt': startsAt + room.seconds * 1000,
      ':expect': room.current,
      ':no': false,
    },
  });
}

// When the leaderboard has had its time the game moves on by itself. Nothing runs on a timer
// for this: every screen asks for the game about once a second, and the first one to ask after
// that moment is what moves it.
async function settle(kv: string, room: Room): Promise<Room> {
  const waitsForHost = boardMs(room) === 0;
  if (room.finished || room.current < 0 || waitsForHost) return room;
  return Date.now() < room.endsAt + ANSWER_MS + boardMs(room) ? room : advance(kv, room);
}

const finish = (kv: string, room: Room): Promise<Room> =>
  updateRoom(kv, room, {
    UpdateExpression: 'SET #finished = :yes',
    ExpressionAttributeNames: pick('#finished'),
    ExpressionAttributeValues: { ':yes': true },
  });

// ---------- starting a game ----------

// How many questions each round could supply right now, for the set-up screen.
async function info(tables: Tables): Promise<RoundCounts> {
  const [songs, entries, custom] = await Promise.all([
    scanChristmasSongs(tables.songs),
    scanActiveEntries(ddb, tables.entries),
    loadCustom(tables.kv),
  ]);
  const mix = soloTracks(entries);
  return {
    xmas: songs.length >= 2 ? songs.length : 0,
    mix: distinctNames(mix.map((t) => t.owner)).length >= 2 ? mix.length : 0,
    trivia: TRIVIA.length,
    custom: custom.length,
  };
}

async function create(
  tables: Tables,
  wanted: RoundCounts,
  seconds: number,
  boardSeconds: number,
  playerName: string,
): Promise<QuizCreated> {
  const want = (n: number) => Math.max(0, Math.min(QUIZ_LIMITS.questionsPerGame, n));
  const warnings: string[] = [];
  const questions: Question[] = [];

  const songs = want(wanted.xmas) > 0 ? await scanChristmasSongs(tables.songs) : [];
  questions.push(...xmasQuestions(songs).slice(0, want(wanted.xmas)));
  if (want(wanted.mix) > 0) {
    try {
      questions.push(...(await mixQuestions(tables, want(wanted.mix))));
    } catch (err) {
      // The rest of the game does not need Spotify, so carry on without this round.
      console.error('Master Mix round left out', err);
      warnings.push('Spotify would not give us the song names just now, so the Master Mix questions were left out.');
    }
  }
  if (want(wanted.trivia) > 0) {
    const askable = shuffled(TRIVIA).filter((q) => !givenAway(q, songs));
    for (const q of askable.slice(0, want(wanted.trivia))) {
      const built = build(q.category, q.prompt, q.options[0], q.options.slice(1), { fact: q.fact });
      if (built) questions.push(built);
    }
  }
  if (want(wanted.custom) > 0) {
    questions.push(...shuffled(await loadCustom(tables.kv)).slice(0, want(wanted.custom)).map(fromCustom));
  }
  if (questions.length === 0) throw new Error('There is nothing to ask yet. Choose at least one round that has questions.');

  const hostToken = randomBytes(16).toString('hex');
  const playerId = randomBytes(6).toString('hex');
  const player = playerName ? newPlayer(cleanName(playerName)) : null;
  const room: Omit<Room, 'pk' | 'code'> = {
    expiresAt: Math.floor(Date.now() / 1000) + ROOM_LIFETIME_SEC,
    hostToken,
    seconds: (QUIZ_LIMITS.seconds as readonly number[]).includes(seconds) ? seconds : 20,
    boardSeconds: (QUIZ_LIMITS.boardSeconds as readonly number[]).includes(boardSeconds) ? boardSeconds : 8,
    questions: shuffled(questions).slice(0, QUIZ_LIMITS.questionsPerGame),
    current: -1,
    startsAt: 0,
    endsAt: 0,
    finished: false,
    players: player ? { [playerId]: player } : {},
  };

  // A code that is already in use just means trying another.
  for (let attempt = 0; ; attempt++) {
    const code = Array.from({ length: 4 }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join('');
    const saved: Room = { ...room, ...roomKey(code), code };
    try {
      await ddb.send(new PutCommand({ TableName: tables.kv, Item: saved, ConditionExpression: 'attribute_not_exists(pk)' }));
    } catch (err) {
      if (err instanceof ConditionalCheckFailedException && attempt < 5) continue;
      throw err;
    }
    const asker = player ? { playerId, token: player.token } : { playerId: '', token: '' };
    return { code, hostToken, player: player ? asker : null, warnings, view: viewOf(saved, asker) };
  }
}

// A Christmas Mix question shows a song's title and artist. That hands over the answer to a
// trivia question about the same song (who released it, say), so such a question sits out any
// game that has the Christmas Mix round. It counts as given away when one song shows both a
// title quoted in the question and the right answer.
function givenAway(q: BankQuestion, songs: XmasSong[]): boolean {
  const plain = (text: string) => text.toLowerCase().replace(/’/g, "'");
  const quoted = [...q.prompt.matchAll(/“([^”]+)”/g)].map((m) => plain(m[1]));
  const right = plain(q.options[0]);
  return songs.some((song) => {
    const shown = plain(`${song.title} ${song.artist}`);
    return shown.includes(right) && quoted.some((title) => shown.includes(title));
  });
}

// Puts the right answer among the wrong ones in random order. Null when there are not at least
// two different answers to choose from.
function build(category: string, prompt: string, right: string, wrong: string[], extra: Partial<Question> = {}): Question | null {
  const others = [...new Set(wrong)].filter((w) => w !== right).slice(0, 3);
  if (others.length === 0) return null;
  const options = shuffled([right, ...others]);
  return { category, prompt, options, answer: options.indexOf(right), ...extra };
}

function fromCustom(q: CustomQuestion): Question {
  const base = { category: 'BIR special', prompt: q.prompt, fact: q.fact };
  // "All of the above" has to stay where its author put it.
  if (q.options.some((o) => /^(all|none|both|neither)\b/i.test(o))) return { ...base, options: q.options, answer: q.answer };
  const options = shuffled(q.options);
  return { ...base, options, answer: options.indexOf(q.options[q.answer]) };
}

// ---------- round: whose Christmas song? ----------

type XmasSong = { id: string; name: string; trackId: string; title: string; artist: string };

async function scanChristmasSongs(songTable: string): Promise<XmasSong[]> {
  const songs: XmasSong[] = [];
  let startKey: Record<string, unknown> | undefined;
  do {
    const page = await ddb.send(
      new ScanCommand({
        TableName: songTable,
        ProjectionExpression: 'id, #name, trackId, title, artist',
        ExpressionAttributeNames: { '#name': 'name' },
        ExclusiveStartKey: startKey,
      }),
    );
    songs.push(...((page.Items ?? []) as XmasSong[]));
    startKey = page.LastEvaluatedKey;
  } while (startKey);
  return songs;
}

const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);
const songLabel = (title: string, artist: string) => `“${clip(title, 60)}” by ${clip(artist, 40)}`;

// One question per song, in random order. Most ask who picked the song; every third one turns
// it round and asks which song a person picked.
function xmasQuestions(songs: XmasSong[]): Question[] {
  const category = 'Christmas Mix';
  return shuffled(songs).flatMap((song, i) => {
    const others = shuffled(songs.filter((s) => s.id !== song.id && !sameName(s.name, song.name)));
    const question =
      i % 3 === 2
        ? build(
            category,
            `Which song did ${song.name} pick?`,
            songLabel(song.title, song.artist),
            others.map((s) => songLabel(s.title, s.artist)),
            { trackId: song.trackId, trackAtReveal: true },
          )
        : build(
            category,
            `Who picked ${songLabel(song.title, song.artist)}?`,
            song.name,
            others.map((s) => s.name),
            { trackId: song.trackId },
          );
    return question ? [question] : [];
  });
}

// ---------- round: whose playlist is it on? (the regular Master Mix) ----------

type SoloTrack = { trackId: string; owner: string };

function distinctNames(names: string[]): string[] {
  const out: string[] = [];
  for (const name of names) if (!out.some((n) => sameName(n, name))) out.push(name);
  return out;
}

// The songs only one person has in the Master Mix: the ones with a single right answer.
function soloTracks(entries: SyncableEntry[]): SoloTrack[] {
  const owners = new Map<string, string[]>();
  for (const entry of entries) {
    for (const uri of entry.trackUris ?? []) owners.set(uri, [...(owners.get(uri) ?? []), entry.name]);
  }
  return [...owners]
    .filter(([uri, names]) => uri.startsWith('spotify:track:') && distinctNames(names).length === 1)
    .map(([uri, names]) => ({ trackId: uri.slice('spotify:track:'.length), owner: names[0] }));
}

async function mixQuestions(tables: Tables, count: number): Promise<Question[]> {
  const solo = soloTracks(await scanActiveEntries(ddb, tables.entries));
  const people = distinctNames(solo.map((t) => t.owner));
  if (people.length < 2) return [];
  const names = await masterTrackNames(tables.kv, solo.map((t) => t.trackId));

  // Deal the songs out person by person so nobody's playlist takes over the round.
  const piles = shuffled(people.map((person) => shuffled(solo.filter((t) => sameName(t.owner, person) && names[t.trackId]))));
  const questions: Question[] = [];
  for (let turn = 0; questions.length < count && piles.some((pile) => pile.length > turn); turn++) {
    for (const pile of piles) {
      const track = pile[turn];
      if (!track || questions.length >= count) continue;
      const [title, artist] = names[track.trackId];
      const question = build(
        'Master Mix',
        `Whose playlist has ${songLabel(title, artist)}?`,
        track.owner,
        shuffled(people.filter((person) => !sameName(person, track.owner))),
        { trackId: track.trackId },
      );
      if (question) questions.push(question);
    }
  }
  return questions;
}

type TrackNames = Record<string, [title: string, artist: string]>;

// The site only stores each entry's song IDs, so the titles come from the master playlist.
// They are saved after the first read: Spotify is only asked again when a song we want is not
// among the saved ones (and not more often than every few minutes).
async function masterTrackNames(kv: string, wanted: string[]): Promise<TrackNames> {
  const saved = (await ddb.send(new GetCommand({ TableName: kv, Key: TRACKS_KEY }))).Item as
    | { tracks: TrackNames; fetchedAt: number }
    | undefined;
  if (saved && (wanted.every((id) => saved.tracks[id]) || Date.now() - saved.fetchedAt < TRACKS_RETRY_MS)) return saved.tracks;
  try {
    const tracks = await fetchMasterTrackNames(await refreshSpotifyToken());
    await ddb.send(new PutCommand({ TableName: kv, Item: { ...TRACKS_KEY, tracks, fetchedAt: Date.now() } }));
    return tracks;
  } catch (err) {
    if (!saved) throw err;
    console.error('Could not refresh the master playlist song names, using the saved ones', err);
    return saved.tracks;
  }
}

async function fetchMasterTrackNames(accessToken: string): Promise<TrackNames> {
  const tracks: TrackNames = {};
  let url: string | null = `https://api.spotify.com/v1/playlists/${MASTER_PLAYLIST_ID}/items?${new URLSearchParams({
    fields: 'next,items(item(id,type,name,artists(name)))',
    limit: '50',
  })}`;
  while (url) {
    const res: Response = await spotifyFetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
    if (!res.ok) throw new Error(`Could not read the master playlist: ${res.status} ${await res.text()}`);
    const page = (await res.json()) as {
      next: string | null;
      items: Array<{ item: { id: string | null; type: string; name: string; artists?: Array<{ name: string }> } | null }>;
    };
    for (const { item } of page.items) {
      if (item?.id && item.type === 'track') tracks[item.id] = [clip(item.name, 80), clip((item.artists ?? []).map((a) => a.name).join(', '), 60)];
    }
    url = page.next;
  }
  return tracks;
}

// ---------- the admin's own questions ----------

async function loadCustom(kv: string): Promise<CustomQuestion[]> {
  const item = (await ddb.send(new GetCommand({ TableName: kv, Key: CUSTOM_KEY }))).Item;
  return (item?.questions as CustomQuestion[] | undefined) ?? [];
}

// With no questions given this only lists them; otherwise the list is replaced with the new one.
async function admin(kv: string, key: string, questions: unknown): Promise<{ questions: CustomQuestion[] }> {
  const adminKey = readOptionalSecret('ADMIN_KEY');
  if (!adminKey) {
    throw new Error('This site has no admin key yet. Add an ADMIN_KEY secret in the Amplify console (Hosting > Secrets), then redeploy.');
  }
  if (key !== adminKey) throw new Error('That admin key is not right.');
  if (questions === undefined || questions === null) return { questions: await loadCustom(kv) };

  const cleaned = cleanCustom(typeof questions === 'string' ? JSON.parse(questions) : questions);
  await ddb.send(new PutCommand({ TableName: kv, Item: { ...CUSTOM_KEY, questions: cleaned } }));
  return { questions: cleaned };
}

function cleanCustom(input: unknown): CustomQuestion[] {
  if (!Array.isArray(input)) throw new Error('The questions did not arrive as a list. Refresh the page and try again.');
  if (input.length > QUIZ_LIMITS.customQuestions) throw new Error(`That is more than ${QUIZ_LIMITS.customQuestions} questions. Remove some first.`);
  return input.map((raw: Partial<CustomQuestion>, i) => {
    const where = `Question ${i + 1}`;
    const prompt = String(raw.prompt ?? '').trim();
    const options = (Array.isArray(raw.options) ? raw.options : []).map((o) => String(o ?? '').trim());
    const fact = String(raw.fact ?? '').trim();
    if (!prompt) throw new Error(`${where} has no question text.`);
    if (prompt.length > QUIZ_LIMITS.prompt) throw new Error(`${where} is too long (up to ${QUIZ_LIMITS.prompt} characters).`);
    if (options.length < 2 || options.length > 4 || options.some((o) => !o)) throw new Error(`${where} needs two to four answers, with none left blank in between.`);
    if (options.some((o) => o.length > QUIZ_LIMITS.option)) throw new Error(`${where} has an answer that is too long (up to ${QUIZ_LIMITS.option} characters).`);
    if (new Set(options.map((o) => o.toLowerCase())).size !== options.length) throw new Error(`${where} has the same answer twice.`);
    if (!Number.isInteger(raw.answer) || raw.answer! < 0 || raw.answer! >= options.length) throw new Error(`${where} has no right answer ticked.`);
    if (fact.length > QUIZ_LIMITS.fact) throw new Error(`${where} has a fun fact that is too long (up to ${QUIZ_LIMITS.fact} characters).`);
    return { prompt, options, answer: raw.answer!, ...(fact ? { fact } : {}) };
  });
}

function shuffled<T>(items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
