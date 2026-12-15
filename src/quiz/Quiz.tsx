import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  QUIZ_LIMITS,
  type QuizRound,
  type RoundCounts,
} from "../../amplify/quiz/types";
import Decor from "../Decor.tsx";
import { setFaviconTheme } from "../favicon";
import Admin from "./Admin.tsx";
import {
  createGame,
  errorText,
  joinGame,
  loadCreds,
  loadInfo,
  loadName,
  saveCreds,
  saveName,
  type Creds,
} from "./api";
import Game from "./Game.tsx";
import "./quiz.css";

// The quiz lives at /quiz/ and is not linked from the main page.
//   /quiz/           join a game, or go and host one
//   /quiz/?g=CODE    that game: the player's screen, the host's big screen, or the join form
//   /quiz/#host      set up a game
//   /quiz/#admin     add your own questions
type Route =
  | { page: "home" | "host" | "admin" }
  | { page: "game"; code: string; watch: boolean };

function readRoute(): Route {
  const params = new URLSearchParams(window.location.search);
  const code = (params.get("g") ?? "").toUpperCase();
  if (/^[A-Z]{4}$/.test(code))
    return { page: "game", code, watch: params.has("watch") };
  if (window.location.hash === "#host") return { page: "host" };
  if (window.location.hash === "#admin") return { page: "admin" };
  return { page: "home" };
}

export default function Quiz() {
  const [route, setRoute] = useState<Route>(readRoute);
  // Carried from the set-up screen to the lobby of the game it made.
  const [notices, setNotices] = useState<string[]>([]);

  useEffect(() => {
    document.body.classList.add("xmas");
    document.title = "BIR Christmas Quiz";
    setFaviconTheme("christmas");
    const onChange = () => setRoute(readRoute());
    window.addEventListener("popstate", onChange);
    window.addEventListener("hashchange", onChange);
    return () => {
      window.removeEventListener("popstate", onChange);
      window.removeEventListener("hashchange", onChange);
    };
  }, []);

  const openGame = useCallback((code: string) => {
    window.history.pushState(null, "", `/quiz/?g=${code}`);
    setRoute(readRoute());
  }, []);

  if (route.page === "game") {
    return (
      <>
        <Decor />
        <GamePage
          key={route.code}
          code={route.code}
          watch={route.watch}
          notices={notices}
        />
      </>
    );
  }

  return (
    <>
      {/* Not behind the admin form: that page is for typing, not for show. */}
      {route.page !== "admin" && <Decor />}
      <div className="page qz-narrow">
        <header className="hero qz-hero">
          <h1>BIR Christmas Quiz</h1>
          <p className="tagline">
            Whose song is whose? Plus Christmas and Santa trivia.
          </p>
        </header>

        {route.page === "home" && (
          <>
            <JoinCard onJoined={openGame} />
            <section className="card">
              <h2>Host a game</h2>
              <p className="lede">
                Put this page on the big screen. Everyone else joins on their
                phone with the code it shows.
              </p>
              <a className="btn" href="#host">
                Set up a game
              </a>
            </section>
          </>
        )}

        {route.page === "host" && (
          <HostSetup
            onCreated={(code, warnings) => {
              setNotices(warnings);
              openGame(code);
            }}
          />
        )}

        {route.page === "admin" && <Admin />}

        <footer>
          <p>
            {route.page !== "home" && (
              <>
                <a href="/quiz/">Back to the quiz</a> ·{" "}
              </>
            )}
            {route.page !== "admin" && (
              <>
                <a href="#admin">Add your own questions</a> ·{" "}
              </>
            )}
            <a href="/">BIR Christmas Mix</a>
          </p>
        </footer>
      </div>
    </>
  );
}

// One game. What shows depends on what this browser holds for it: a player's seat, the host
// key, or nothing yet (then it offers to join).
function GamePage({
  code,
  watch,
  notices,
}: {
  code: string;
  watch: boolean;
  notices: string[];
}) {
  const [creds, setCreds] = useState<Creds>(() => loadCreds(code));
  const [removedNote, setRemovedNote] = useState(false);

  const onRemoved = useCallback(() => {
    setCreds((current) => {
      const rest = { hostToken: current.hostToken };
      saveCreds(code, rest);
      return rest;
    });
    setRemovedNote(true);
  }, [code]);

  if (!creds.playerId && !creds.hostToken && !watch) {
    return (
      <div className="page qz-narrow">
        <header className="hero qz-hero">
          <h1>BIR Christmas Quiz</h1>
        </header>
        {removedNote && (
          <p className="alert error">
            You are no longer in this game. You can join again below.
          </p>
        )}
        <JoinCard
          code={code}
          onJoined={() => {
            setRemovedNote(false);
            setCreds(loadCreds(code));
          }}
        />
        <footer>
          <p>
            <a href={`/quiz/?g=${code}&watch`}>Just watch this game</a> ·{" "}
            <a href="/quiz/">Join a different game</a>
          </p>
        </footer>
      </div>
    );
  }

  return (
    <Game
      key={creds.playerId ?? "screen"}
      code={code}
      creds={creds}
      notices={notices}
      onRemoved={onRemoved}
    />
  );
}

function JoinCard({
  code: fixedCode,
  onJoined,
}: {
  // Set when the link (or the QR code) already says which game.
  code?: string;
  onJoined: (code: string) => void;
}) {
  const [code, setCode] = useState(fixedCode ?? "");
  const [name, setName] = useState(loadName);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const joined = await joinGame(code, name);
      const game = joined.view.code;
      // Keep the host key if this browser also started the game.
      saveCreds(game, {
        ...loadCreds(game),
        playerId: joined.playerId,
        token: joined.token,
      });
      saveName(name.trim());
      onJoined(game);
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <section className="card">
      <h2>{fixedCode ? `Join game ${fixedCode}` : "Join a game"}</h2>
      <form onSubmit={onSubmit}>
        <div className="row">
          {!fixedCode && (
            <label>
              Game code
              <input
                className="qz-code-input"
                value={code}
                onChange={(e) =>
                  setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, ""))
                }
                maxLength={4}
                placeholder="ABCD"
                required
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
              />
            </label>
          )}
          <label>
            Your name
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={QUIZ_LIMITS.name}
              required
              autoComplete="given-name"
            />
          </label>
        </div>
        {error && (
          <p className="alert error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" disabled={busy}>
          {busy ? "Joining…" : "Join"}
        </button>
      </form>
    </section>
  );
}

const ROUNDS: { key: QuizRound; title: string; about: string; start: number }[] = [
  {
    key: "xmas",
    title: "Whose Christmas song?",
    about: "Who picked each song in the Christmas Mix.",
    start: 10,
  },
  {
    key: "mix",
    title: "Whose playlist is it on?",
    about: "Songs from the regular Master Mix that only one person has.",
    start: 5,
  },
  {
    key: "trivia",
    title: "Christmas and Santa trivia",
    about: "Santa, traditions, movies and music.",
    start: 10,
  },
  {
    key: "custom",
    title: "Your own questions",
    about: "The ones added on the admin page.",
    start: QUIZ_LIMITS.questionsPerGame,
  },
];

function HostSetup({
  onCreated,
}: {
  onCreated: (code: string, warnings: string[]) => void;
}) {
  const [available, setAvailable] = useState<RoundCounts | null>(null);
  // What is typed in each box. It may be empty or too high while someone is typing; the number
  // actually used is worked out below.
  const [typed, setTyped] = useState<Record<QuizRound, string>>({
    xmas: "0",
    mix: "0",
    trivia: "0",
    custom: "0",
  });
  const [seconds, setSeconds] = useState(20);
  const [boardSeconds, setBoardSeconds] = useState(8);
  const [playing, setPlaying] = useState(false);
  const [name, setName] = useState(loadName);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadInfo()
      .then((info) => {
        setAvailable(info);
        setTyped(
          Object.fromEntries(
            ROUNDS.map((r) => [r.key, String(Math.min(r.start, info[r.key]))]),
          ) as Record<QuizRound, string>,
        );
      })
      .catch((err: unknown) => setError(errorText(err)));
  }, []);

  const countOf = (key: QuizRound) =>
    Math.min(available?.[key] ?? 0, parseInt(typed[key], 10) || 0);
  const counts: RoundCounts = {
    xmas: countOf("xmas"),
    mix: countOf("mix"),
    trivia: countOf("trivia"),
    custom: countOf("custom"),
  };

  const total = Math.min(
    QUIZ_LIMITS.questionsPerGame,
    counts.xmas + counts.mix + counts.trivia + counts.custom,
  );
  // Each question: 4 seconds of "get ready", the time to answer, 6 seconds on the answer and
  // then the leaderboard (guessing 10 seconds when the host moves it on by hand).
  const perQuestion = 4 + seconds + 6 + (boardSeconds || 10);
  const minutes = Math.max(1, Math.round((total * perQuestion) / 60));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const made = await createGame(
        counts,
        seconds,
        boardSeconds,
        playing ? name : null,
      );
      saveCreds(made.code, {
        hostToken: made.hostToken,
        playerId: made.player?.playerId,
        token: made.player?.token,
      });
      if (playing) saveName(name.trim());
      onCreated(made.code, made.warnings);
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <section className="card">
      <h2>Set up a game</h2>
      <p className="lede">
        Choose how many questions to take from each round. They are asked in a
        random order.
      </p>
      <form onSubmit={onSubmit}>
        <div className="qz-rounds">
          {ROUNDS.map((round) => {
            const max = available?.[round.key] ?? 0;
            return (
              <label className="qz-round" key={round.key}>
                <span>
                  <strong>{round.title}</strong>
                  <small>
                    {round.about}{" "}
                    {available === null
                      ? ""
                      : max === 0
                        ? "None available yet."
                        : `${max} available.`}
                  </small>
                </span>
                <input
                  inputMode="numeric"
                  aria-label={`Questions from ${round.title}`}
                  value={typed[round.key]}
                  disabled={max === 0}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) =>
                    setTyped({
                      ...typed,
                      [round.key]: e.target.value.replace(/\D/g, "").slice(0, 3),
                    })
                  }
                  // Leaving the box shows what will really be used.
                  onBlur={() =>
                    setTyped({ ...typed, [round.key]: String(counts[round.key]) })
                  }
                />
              </label>
            );
          })}
        </div>

        <fieldset className="qz-seconds">
          <legend>Seconds to answer each question</legend>
          {QUIZ_LIMITS.seconds.map((s) => (
            <label key={s} className={s === seconds ? "on" : undefined}>
              <input
                type="radio"
                name="seconds"
                checked={s === seconds}
                onChange={() => setSeconds(s)}
              />
              {s}
            </label>
          ))}
        </fieldset>

        <fieldset className="qz-seconds">
          <legend>Seconds to show the leaderboard after each question</legend>
          {QUIZ_LIMITS.boardSeconds.map((s) => (
            <label key={s} className={s === boardSeconds ? "on" : undefined}>
              <input
                type="radio"
                name="board"
                checked={s === boardSeconds}
                onChange={() => setBoardSeconds(s)}
              />
              {s === 0 ? "Until I click Next" : s}
            </label>
          ))}
        </fieldset>
        <p className="hint">
          Every question runs for its full time, then shows the answer, then
          the leaderboard, then moves on by itself.
        </p>

        <label className="check">
          <input
            type="checkbox"
            checked={playing}
            onChange={(e) => setPlaying(e.target.checked)}
          />
          I'm playing too, on this device (no big screen)
        </label>
        {playing && (
          <label>
            Your name
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={QUIZ_LIMITS.name}
              required
              autoComplete="given-name"
            />
          </label>
        )}

        {error && (
          <p className="alert error" role="alert">
            {error}
          </p>
        )}
        <p className="hint">
          {total === 0
            ? "Choose at least one question."
            : `${total} question${total === 1 ? "" : "s"}, about ${minutes} minute${minutes === 1 ? "" : "s"}.`}
        </p>
        <button type="submit" disabled={busy || available === null || total === 0}>
          {busy ? "Creating…" : "Create game"}
        </button>
      </form>
    </section>
  );
}
