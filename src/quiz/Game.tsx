import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import qrcode from "qrcode-generator";
import type {
  QuizPhase,
  QuizPlayerView,
  QuizQuestionView,
  QuizView,
} from "../../amplify/quiz/types";
import {
  answerQuestion,
  errorText,
  hostAction,
  loadState,
  type Creds,
  type HostAction,
} from "./api";

const POLL_MS = 1000;
// Once a game is over nothing changes, so there is little to ask about.
const POLL_AFTER_END_MS = 15_000;
const LETTERS = ["A", "B", "C", "D"];

// "closing" is the moment between this screen's clock running out and the answer arriving.
type Stage = QuizPhase | "closing";

// The server only says where the game was when it answered. Between answers the screen follows
// the clock itself: the question shows at startsAt, stops taking answers at endsAt, and the
// leaderboard takes over from the answer at scoresAt.
function stageOf(view: QuizView, now: number): Stage {
  const q = view.question;
  if (!q || view.phase === "lobby" || view.phase === "final") return view.phase;
  if (view.phase === "countdown" && now < q.startsAt) return "countdown";
  if (view.phase === "countdown" || view.phase === "question")
    return now < q.endsAt ? "question" : "closing";
  return view.phase === "scores" || now >= q.scoresAt ? "scores" : "reveal";
}

// How long to wait before asking for the game again. Normally a second, but when the game is
// about to change (answers close, or the leaderboard's time is up) ask just after that moment,
// a little spread out so every phone does not ask in the same instant.
function pollDelay(view: QuizView | null, now: number): number {
  if (!view) return POLL_MS;
  if (view.phase === "final") return POLL_AFTER_END_MS;
  const q = view.question;
  const change = !q
    ? null
    : view.phase === "countdown" || view.phase === "question"
      ? q.endsAt
      : q.nextAt;
  if (change === null || change - now > POLL_MS) return POLL_MS;
  return Math.max(0, change - now) + 80 + Math.random() * 320;
}

type Run = (request: () => Promise<QuizView>) => Promise<void>;

// Keeps one game up to date by asking for it about once a second, and works out how far this
// device's clock is from the server's so every screen counts down together.
function useGame(code: string, creds: Creds) {
  const [view, setView] = useState<QuizView | null>(null);
  const [gone, setGone] = useState<string | null>(null);
  const [misses, setMisses] = useState(0);
  const clock = useRef({ offset: 0, trip: Infinity, at: 0 });
  const newest = useRef<QuizView | null>(null);

  const accept = useCallback((next: QuizView, sentAt: number) => {
    const received = Date.now();
    const trip = received - sentAt;
    // The quickest round trip gives the best estimate; refresh it now and then anyway.
    if (trip <= clock.current.trip || received - clock.current.at > 15_000) {
      clock.current = {
        offset: next.now + trip / 2 - received,
        trip,
        at: received,
      };
    }
    // Answers can arrive out of order; never go back to an older one.
    if (newest.current && next.now < newest.current.now) return;
    newest.current = next;
    setMisses(0);
    setView(next);
  }, []);

  const { playerId, token } = creds;
  useEffect(() => {
    let stopped = false;
    let busy = false;
    let timer: number | undefined;

    async function poll() {
      window.clearTimeout(timer);
      // A hidden tab or a locked phone stops asking; it catches up the moment it is back.
      if (stopped || busy || document.hidden) return;
      busy = true;
      const sentAt = Date.now();
      try {
        accept(await loadState(code, { playerId, token }), sentAt);
      } catch (err) {
        const message = errorText(err);
        if (/no game with that code/i.test(message)) {
          setGone(message);
          return;
        }
        setMisses((n) => n + 1);
      } finally {
        busy = false;
      }
      if (!stopped)
        timer = window.setTimeout(
          poll,
          pollDelay(newest.current, Date.now() + clock.current.offset),
        );
    }
    const onVisible = () => void poll();
    document.addEventListener("visibilitychange", onVisible);
    void poll();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [code, playerId, token, accept]);

  // Answering and the host buttons get the game back straight away, without waiting for the
  // next round of asking.
  const run: Run = useCallback(
    async (request) => {
      const sentAt = Date.now();
      accept(await request(), sentAt);
    },
    [accept],
  );

  return { view, gone, offline: misses >= 3, clock, run };
}

// Re-renders ten times a second while a game is under way, for the clocks and the leaderboard.
function useTicker(active: boolean) {
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setTick((t) => t + 1), 100);
    return () => window.clearInterval(id);
  }, [active]);
}

const ordinal = (n: number) => {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
};
const points = new Intl.NumberFormat("en-CA");

export default function Game({
  code,
  creds,
  notices,
  onRemoved,
}: {
  code: string;
  creds: Creds;
  // Things the host should know about the game just made (a round that was left out).
  notices: string[];
  // This browser's player is no longer in the game (the host removed them).
  onRemoved: () => void;
}) {
  const { view, gone, offline, clock, run } = useGame(code, creds);
  useTicker(!!view && view.phase !== "lobby" && view.phase !== "final");

  const removed = !!creds.playerId && view !== null && view.me === null;
  useEffect(() => {
    if (removed) onRemoved();
  }, [removed, onRemoved]);

  if (gone) {
    return (
      <div className="page qz-narrow">
        <section className="card">
          <h2>This game is gone</h2>
          <p className="lede">{gone}</p>
          <a className="btn" href="/quiz/">
            Back to the quiz
          </a>
        </section>
      </div>
    );
  }
  if (!view || removed) return <p className="muted qz-loading">Loading…</p>;

  const now = Date.now() + clock.current.offset;
  const stage = stageOf(view, now);
  const shared = { code, creds, view, stage, now, run };
  return (
    <>
      {offline && (
        <p className="qz-offline" role="status">
          Reconnecting…
        </p>
      )}
      {creds.playerId ? (
        <Phone {...shared} />
      ) : (
        <BigScreen {...shared} notices={notices} />
      )}
    </>
  );
}

type ScreenProps = {
  code: string;
  creds: Creds;
  view: QuizView;
  stage: Stage;
  now: number;
  run: Run;
};

// ---------- the player's own screen ----------

function Phone({ code, creds, view, stage, now, run }: ScreenProps) {
  const q = view.question;
  const rank = view.players.findIndex((p) => p.id === creds.playerId) + 1;
  const me = view.players[rank - 1];
  // Shown as locked in the moment it is tapped, before the server has answered.
  const [tapped, setTapped] = useState<{
    index: number;
    choice: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const answered =
    view.me?.choice ?? (tapped && tapped.index === q?.index ? tapped.choice : null);

  async function pick(choice: number) {
    if (!q || answered !== null) return;
    setTapped({ index: q.index, choice });
    setError(null);
    try {
      await run(() => answerQuestion(code, creds, q.index, choice));
    } catch (err) {
      setTapped(null);
      setError(errorText(err));
    }
  }

  return (
    <div className="qz-phone">
      <header className="qz-me">
        <strong>{me?.name}</strong>
        <span>{points.format(me?.score ?? 0)} pts</span>
      </header>

      {stage === "lobby" && (
        <section className="card qz-wait">
          <h2>You're in, {me?.name}!</h2>
          <p className="lede">
            {creds.hostToken
              ? "Start when everyone has joined."
              : "Waiting for the host to start the quiz."}
          </p>
          <p className="muted">
            {view.players.length} playing · {view.total} questions
          </p>
        </section>
      )}

      {stage === "countdown" && q && <GetReady q={q} view={view} now={now} />}

      {(stage === "question" || stage === "closing") && q && (
        <section className="qz-question">
          <QuestionHead q={q} view={view} />
          <h2 className="qz-prompt">{q.prompt}</h2>
          <Timer q={q} view={view} now={now} />
          <div className="qz-options">
            {q.options.map((option, i) => (
              <button
                type="button"
                key={i}
                className={`qz-option o${i}${answered === i ? " chosen" : ""}${answered !== null && answered !== i ? " faded" : ""}`}
                disabled={answered !== null || stage === "closing"}
                onClick={() => pick(i)}
              >
                <b>{LETTERS[i]}</b>
                <span>{option}</span>
              </button>
            ))}
          </div>
          <p className="qz-status" role="status">
            {stage === "closing"
              ? "Time's up…"
              : answered !== null
                ? "Locked in. Waiting for everyone else…"
                : ""}
          </p>
          {error && <p className="alert error">{error}</p>}
        </section>
      )}

      {stage === "reveal" && q && (
        <section className="qz-question">
          <QuestionHead q={q} view={view} />
          <Verdict q={q} choice={view.me?.choice ?? null} gained={me?.gained ?? 0} />
          <h2 className="qz-prompt small">{q.prompt}</h2>
          <Options q={q} mine={view.me?.choice ?? null} />
          {q.fact && <p className="qz-fact">{q.fact}</p>}
        </section>
      )}

      {stage === "scores" && q && (
        <section className="qz-question">
          <QuestionHead q={q} view={view} />
          <p className="qz-rank">
            You are <strong>{ordinal(rank)}</strong> of {view.players.length}
          </p>
          <ScoreBoard
            players={view.players}
            limit={5}
            me={creds.playerId}
            elapsed={now - q.scoresAt}
          />
        </section>
      )}

      {stage === "final" && (
        <section className="qz-question">
          <div className="qz-verdict right">
            <strong>You finished {ordinal(rank)}</strong>
            <span>{points.format(me?.score ?? 0)} points</span>
          </div>
          <Leaderboard players={view.players} limit={10} me={creds.playerId} />
        </section>
      )}

      {creds.hostToken && (
        <HostControls code={code} creds={creds} view={view} stage={stage} run={run} />
      )}
    </div>
  );
}

function Verdict({
  q,
  choice,
  gained,
}: {
  q: QuizQuestionView;
  choice: number | null;
  gained: number;
}) {
  if (choice === null)
    return (
      <div className="qz-verdict wrong">
        <strong>No answer in time</strong>
        <span>It was {q.options[q.answer ?? 0]}</span>
      </div>
    );
  if (choice === q.answer)
    return (
      <div className="qz-verdict right">
        <strong>Correct!</strong>
        <span>+{points.format(gained)} points</span>
      </div>
    );
  return (
    <div className="qz-verdict wrong">
      <strong>Not this time</strong>
      <span>It was {q.options[q.answer ?? 0]}</span>
    </div>
  );
}

// ---------- the shared screen everyone watches ----------

function BigScreen({
  code,
  creds,
  view,
  stage,
  now,
  run,
  notices,
}: ScreenProps & { notices: string[] }) {
  const q = view.question;
  const isHost = !!creds.hostToken;
  const joinUrl = `${window.location.origin}/quiz/?g=${code}`;
  const answeredCount = view.players.filter((p) => p.answered).length;
  const [error, setError] = useState<string | null>(null);

  async function kick(player: QuizPlayerView) {
    if (!window.confirm(`Remove ${player.name} from the game?`)) return;
    setError(null);
    try {
      await run(() => hostAction(code, creds, "kick", -1, player.id));
    } catch (err) {
      setError(errorText(err));
    }
  }

  return (
    <div className="qz-screen">
      <header className="qz-bar">
        <strong>🎄 BIR Christmas Quiz</strong>
        <span>
          Join at <b>{window.location.host}/quiz</b> with code <b className="qz-code-small">{code}</b>
        </span>
        <span>{view.players.length} playing</span>
      </header>

      {stage === "lobby" && (
        <section className="qz-lobby">
          <div className="card qz-join">
            <div>
              <p className="qz-step">On your phone, go to</p>
              <p className="qz-url">{window.location.host}/quiz</p>
              <p className="qz-step">and enter the code</p>
              <p className="qz-code">{code}</p>
            </div>
            <div className="qz-qr">
              <QrCode text={joinUrl} />
              <p className="muted">or scan this</p>
            </div>
          </div>
          {notices.map((notice) => (
            <p className="alert error" key={notice}>
              {notice}
            </p>
          ))}
          <div className="qz-chips">
            {view.players.length === 0 && (
              <p className="muted">Nobody has joined yet.</p>
            )}
            {view.players.map((p) =>
              isHost ? (
                <button
                  type="button"
                  className="qz-chip"
                  key={p.id}
                  title={`Remove ${p.name}`}
                  onClick={() => kick(p)}
                >
                  {p.name} <i aria-hidden="true">×</i>
                </button>
              ) : (
                <span className="qz-chip" key={p.id}>
                  {p.name}
                </span>
              ),
            )}
          </div>
          {error && <p className="alert error">{error}</p>}
        </section>
      )}

      {stage === "countdown" && q && <GetReady q={q} view={view} now={now} />}

      {/* One block from the question through its answer to the leaderboard, so a song the host
          started keeps playing the whole way. */}
      {(stage === "question" ||
        stage === "closing" ||
        stage === "reveal" ||
        stage === "scores") &&
        q && (
          <section className="qz-question">
            <QuestionHead q={q} view={view} />
            {stage !== "scores" && <h2 className="qz-prompt">{q.prompt}</h2>}
            {(stage === "question" || stage === "closing") && (
              <Timer q={q} view={view} now={now} />
            )}
            {stage !== "scores" && <Options q={q} mine={null} />}
            {(stage === "question" || stage === "closing") && (
              <p className="qz-status" role="status">
                {stage === "closing"
                  ? "Time's up…"
                  : `${answeredCount} of ${view.players.length} answered`}
              </p>
            )}
            {stage === "reveal" && q.fact && <p className="qz-fact">{q.fact}</p>}
            {stage === "scores" && (
              <div className="qz-standings">
                <h2>Scores</h2>
                <ScoreBoard
                  players={view.players}
                  limit={10}
                  elapsed={now - q.scoresAt}
                />
              </div>
            )}
            {q.trackId && <SongPlayer key={q.trackId} trackId={q.trackId} />}
          </section>
        )}

      {stage === "final" && <Podium players={view.players} />}

      {isHost && (
        <HostControls code={code} creds={creds} view={view} stage={stage} run={run} keys />
      )}
    </div>
  );
}

function GetReady({
  q,
  view,
  now,
}: {
  q: QuizQuestionView;
  view: QuizView;
  now: number;
}) {
  return (
    <section className="qz-ready">
      <p className="qz-step">
        Question {q.index + 1} of {view.total}
      </p>
      <h2>{q.category}</h2>
      <p className="qz-count">
        {Math.max(1, Math.ceil((q.startsAt - now) / 1000))}
      </p>
    </section>
  );
}

function QuestionHead({ q, view }: { q: QuizQuestionView; view: QuizView }) {
  return (
    <p className="qz-head">
      <span>
        Question {q.index + 1} of {view.total}
      </span>
      <span>{q.category}</span>
    </p>
  );
}

function Timer({
  q,
  view,
  now,
}: {
  q: QuizQuestionView;
  view: QuizView;
  now: number;
}) {
  const left = Math.max(0, q.endsAt - now);
  const share = Math.min(1, left / (view.seconds * 1000));
  return (
    <div className={`qz-timer${left < 5000 ? " low" : ""}`}>
      <div className="qz-timer-track">
        <i style={{ width: `${share * 100}%` }} />
      </div>
      <span>{Math.ceil(left / 1000)}</span>
    </div>
  );
}

// The answers as tiles. Once the question is revealed the right one is marked, the others fade
// and each shows how many people picked it.
function Options({ q, mine }: { q: QuizQuestionView; mine: number | null }) {
  const revealed = q.answer !== null;
  return (
    <div className="qz-options">
      {q.options.map((option, i) => (
        <div
          key={i}
          className={`qz-option o${i}${revealed ? (i === q.answer ? " right" : " faded") : ""}${mine === i ? " chosen" : ""}`}
        >
          <b>{revealed && i === q.answer ? "✓" : LETTERS[i]}</b>
          <span>{option}</span>
          {q.counts && <em>{q.counts[i]}</em>}
        </div>
      ))}
    </div>
  );
}

function SongPlayer({ trackId }: { trackId: string }) {
  return (
    <iframe
      className="qz-song"
      title="Play this song"
      src={`https://open.spotify.com/embed/track/${trackId}?utm_source=generator&theme=0`}
      width="100%"
      height={80}
      frameBorder="0"
      allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
    />
  );
}

function Leaderboard({
  players,
  limit,
  me,
}: {
  players: QuizPlayerView[];
  limit: number;
  me?: string;
}) {
  const myIndex = players.findIndex((p) => p.id === me);
  const rows = players.slice(0, limit).map((p, i) => ({ p, rank: i + 1 }));
  // Whoever is looking always sees their own row, even below the cut.
  if (myIndex >= limit) rows.push({ p: players[myIndex], rank: myIndex + 1 });
  return (
    <ol className="qz-scores">
      {rows.map(({ p, rank }) => (
        <li key={p.id} className={p.id === me ? "me" : undefined}>
          <span className="qz-pos">{rank}</span>
          <span className="qz-name">{p.name}</span>
          {!!p.gained && <span className="qz-gain">+{points.format(p.gained)}</span>}
          <span className="qz-pts">{points.format(p.score)}</span>
        </li>
      ))}
    </ol>
  );
}

// The leaderboard after a question, played out in three beats: everyone where they stood before
// the question, then the points just won counting up, then the rows sliding into the new order.
const BOARD_COUNT_FROM_MS = 900;
const BOARD_COUNT_FOR_MS = 1200;
const BOARD_REORDER_AT_MS = 2500;

function ScoreBoard({
  players,
  limit,
  me,
  elapsed,
}: {
  // Already in the new order, points from this question included.
  players: QuizPlayerView[];
  limit: number;
  me?: string;
  // Milliseconds since the leaderboard came up.
  elapsed: number;
}) {
  const shown = players.slice(0, limit);
  const before = (p: QuizPlayerView) => p.score - (p.gained ?? 0);
  const oldOrder = [...shown].sort(
    (a, b) => before(b) - before(a) || a.name.localeCompare(b.name),
  );
  const reordered = elapsed >= BOARD_REORDER_AT_MS;
  const order = reordered ? shown : oldOrder;
  const share = Math.min(
    1,
    Math.max(0, (elapsed - BOARD_COUNT_FROM_MS) / BOARD_COUNT_FOR_MS),
  );
  // Fast at first, easing into the final number.
  const counted = 1 - (1 - share) ** 3;

  return (
    <ol
      className="qz-scores qz-moving"
      style={{ "--rows": shown.length } as CSSProperties}
    >
      {/* Always listed in the same order; each row is moved to its place, so a change of
          place slides instead of jumping. */}
      {shown.map((p) => {
        const place = order.indexOf(p);
        const climbed = reordered && place < oldOrder.indexOf(p);
        return (
          <li
            key={p.id}
            className={`${p.id === me ? "me" : ""}${climbed ? " climbed" : ""}`}
            style={{ "--place": place } as CSSProperties}
          >
            <span className="qz-pos">{place + 1}</span>
            <span className="qz-name">{p.name}</span>
            {!!p.gained && (
              <span className={`qz-gain${share >= 1 ? " added" : ""}`}>
                +{points.format(p.gained)}
              </span>
            )}
            <span className="qz-pts">
              {points.format(Math.round(before(p) + (p.gained ?? 0) * counted))}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Podium({ players }: { players: QuizPlayerView[] }) {
  // Second, first, third: the winner stands in the middle.
  const steps = [players[1], players[0], players[2]];
  return (
    <section className="qz-final">
      <h2>Final scores</h2>
      {players.length === 0 && <p className="muted">Nobody played this one.</p>}
      <div className="qz-podium">
        {steps.map(
          (p, i) =>
            p && (
              <div key={p.id} className={`qz-place-${[2, 1, 3][i]}`}>
                <strong>{p.name}</strong>
                <span>{points.format(p.score)}</span>
                <div>{["🥈", "🏆", "🥉"][i]}</div>
              </div>
            ),
        )}
      </div>
      {players.length > 3 && (
        <ol className="qz-scores qz-rest" start={4}>
          {players.slice(3).map((p, i) => (
            <li key={p.id}>
              <span className="qz-pos">{i + 4}</span>
              <span className="qz-name">{p.name}</span>
              <span className="qz-pts">{points.format(p.score)}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function QrCode({ text }: { text: string }) {
  const { size, path } = useMemo(() => {
    const qr = qrcode(0, "M");
    qr.addData(text);
    qr.make();
    const count = qr.getModuleCount();
    let d = "";
    for (let row = 0; row < count; row++) {
      for (let col = 0; col < count; col++) {
        if (qr.isDark(row, col)) d += `M${col} ${row}h1v1h-1z`;
      }
    }
    return { size: count, path: d };
  }, [text]);
  // Four empty modules all round, which scanners need.
  return (
    <svg
      viewBox={`-4 -4 ${size + 8} ${size + 8}`}
      role="img"
      aria-label="QR code to join the game"
      shapeRendering="crispEdges"
    >
      <rect x={-4} y={-4} width={size + 8} height={size + 8} fill="#fff" />
      <path d={path} fill="#000" />
    </svg>
  );
}

// ---------- the host's buttons ----------

function HostControls({
  code,
  creds,
  view,
  stage,
  run,
  keys = false,
}: {
  code: string;
  creds: Creds;
  view: QuizView;
  stage: Stage;
  run: Run;
  // On the big screen the space bar and the right arrow press the main button.
  keys?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const expect = view.question?.index ?? -1;

  const send = useCallback(
    async (action: HostAction) => {
      setBusy(true);
      setError(null);
      try {
        await run(() => hostAction(code, creds, action, expect));
      } catch (err) {
        setError(errorText(err));
      } finally {
        setBusy(false);
      }
    },
    [code, creds, expect, run],
  );

  const lastQuestion = expect + 1 >= view.total;
  const main: { label: string; action: HostAction; disabled?: boolean } | null =
    stage === "lobby"
      ? {
          label: "Start the quiz",
          action: "next",
          disabled: view.players.length === 0,
        }
      : stage === "scores"
        ? {
            label: lastQuestion ? "Show the final scores" : "Next question",
            action: "next",
          }
        : null;

  const canPress = keys && main !== null && !main.disabled && !busy;
  useEffect(() => {
    if (!canPress) return;
    function onKey(e: KeyboardEvent) {
      if (e.code !== "Space" && e.code !== "ArrowRight") return;
      // A focused button already answers the space bar itself.
      if (e.target instanceof HTMLElement && e.target.closest("button, a, input, iframe"))
        return;
      e.preventDefault();
      void send("next");
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [canPress, send]);

  return (
    <div className="qz-host">
      {error && <p className="alert error">{error}</p>}
      <div className="qz-buttons">
        {main && (
          <button
            type="button"
            className="big"
            disabled={busy || main.disabled}
            onClick={() => send(main.action)}
          >
            {main.label}
          </button>
        )}
        {stage === "question" && (
          <button
            type="button"
            className="ghost"
            disabled={busy}
            onClick={() => send("reveal")}
          >
            Stop the clock
          </button>
        )}
        {stage === "final" && (
          <a className="btn" href="/quiz/#host">
            Set up another game
          </a>
        )}
        {stage !== "lobby" && stage !== "final" && (
          <button
            type="button"
            className="link"
            disabled={busy}
            onClick={() => {
              if (window.confirm("End the game now and show the final scores?"))
                void send("end");
            }}
          >
            End game
          </button>
        )}
      </div>
      {stage === "scores" && view.question?.nextAt != null && (
        <p className="hint">Moves on by itself. The button skips the wait.</p>
      )}
      {keys && main && !main.disabled && view.question?.nextAt == null && (
        <p className="hint">Space bar or → works too.</p>
      )}
    </div>
  );
}
