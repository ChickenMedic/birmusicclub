import { useEffect, useState, type CSSProperties, type FormEvent } from "react";
import {
  client,
  ConfirmWord,
  countFormat,
  dateFormat,
  loadAdminKey,
  plural,
  readStorage,
  useAdmin,
  useVisits,
  writeStorage,
} from "./App.tsx";

type Song = {
  id: string;
  name: string;
  trackId: string;
  title: string;
  artist: string;
  addedAt: string;
};

// The key to remove a song lives only in the browser that added it (or the admin's).
const editKey = (id: string) => `bir-xmas-${id}`;
const removeToken = (id: string) => readStorage(editKey(id)) ?? loadAdminKey();

const star = (cx: number, cy: number, outer: number, inner: number) =>
  Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? inner : outer;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
  }).join(" ");

// Fairy lights along the three garlands, top tier first.
const BULBS: [x: number, y: number, color: string][] = [
  [80, 86, "#ff5c5c"],
  [100, 91, "#ffd93d"],
  [120, 88, "#6ec6ff"],
  [66, 135, "#ffd93d"],
  [88, 143, "#6ec6ff"],
  [111, 144, "#ff5c5c"],
  [133, 139, "#ffffff"],
  [54, 190, "#6ec6ff"],
  [76, 197, "#ff5c5c"],
  [100, 200, "#ffffff"],
  [124, 198, "#ffd93d"],
  [147, 192, "#ff5c5c"],
];
const BAUBLES: [x: number, y: number, color: string][] = [
  [100, 64, "#e5484d"],
  [84, 112, "#f0c650"],
  [118, 118, "#e5484d"],
  [72, 164, "#e5484d"],
  [104, 170, "#6ec6ff"],
  [134, 168, "#f0c650"],
];

function ChristmasTree() {
  return (
    <div className="tree-wrap" aria-hidden="true">
      <svg className="tree" viewBox="0 0 200 244" width="208" height="254">
        <defs>
          <linearGradient id="tree-green" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#35b56c" />
            <stop offset="1" stopColor="#0e6336" />
          </linearGradient>
        </defs>
        <rect x="88" y="208" width="24" height="30" rx="3" fill="#6b4226" />
        <path d="M100 96 L172 210 Q100 228 28 210 Z" fill="url(#tree-green)" />
        <path d="M100 58 L156 154 Q100 170 44 154 Z" fill="url(#tree-green)" />
        <path d="M100 22 L140 100 Q100 114 60 100 Z" fill="url(#tree-green)" />
        <g fill="none" stroke="#f0c650" strokeWidth="2" strokeOpacity="0.75">
          <path d="M71 82 Q100 98 129 84" />
          <path d="M58 131 Q100 154 141 135" />
          <path d="M45 186 Q100 212 155 188" />
        </g>
        {BAUBLES.map(([x, y, color]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="5.5" fill={color} />
        ))}
        {BULBS.map(([x, y, color], i) => (
          <circle
            key={`${x}-${y}`}
            className="bulb"
            cx={x}
            cy={y}
            r="3.2"
            fill={color}
            style={{ animationDelay: `${(i * 0.37) % 2.4}s` }}
          />
        ))}
        <polygon
          className="tree-star"
          points={star(100, 22, 17, 7)}
          fill="#ffd93d"
        />
      </svg>
    </div>
  );
}

// Ornaments falling down the two side gutters. `p` is how far into the gutter (0 = the edge).
const ORNAMENT_COLORS = ["#e5484d", "#f0c650", "#2fbf71", "#6ec6ff", "#d9dde3"];
const ORNAMENTS = [
  { p: 0.2, size: 30, dur: 14, delay: -1 },
  { p: 0.7, size: 24, dur: 17, delay: -9 },
  { p: 0.9, size: 34, dur: 12, delay: -5 },
  { p: 0.1, size: 26, dur: 19, delay: -13 },
  { p: 0.5, size: 22, dur: 15, delay: -3 },
  { p: 0.35, size: 32, dur: 16, delay: -11 },
  { p: 1.0, size: 26, dur: 13, delay: -7 },
  { p: 0.6, size: 20, dur: 20, delay: -16 },
  { p: 0.0, size: 28, dur: 18, delay: -6 },
  { p: 0.8, size: 30, dur: 15, delay: -12 },
  { p: 0.45, size: 24, dur: 21, delay: -18 },
  { p: 0.25, size: 22, dur: 13, delay: -10 },
  { p: 0.75, size: 28, dur: 22, delay: -2 },
  { p: 0.55, size: 32, dur: 18, delay: -15 },
];

function Ornaments() {
  return (
    <div className="ornaments" aria-hidden="true">
      {ORNAMENTS.map((o, i) => (
        <span
          key={i}
          className={`orn ${i % 2 ? "r" : "l"}`}
          style={
            {
              "--p": o.p,
              "--size": `${o.size}px`,
              "--dur": `${o.dur}s`,
              "--delay": `${o.delay}s`,
            } as CSSProperties
          }
        >
          <svg viewBox="0 0 40 52">
            <circle
              cx="20"
              cy="5"
              r="3.5"
              fill="none"
              stroke="#d9c27a"
              strokeWidth="2"
            />
            <rect x="15" y="8" width="10" height="7" rx="2" fill="#d9c27a" />
            <circle
              cx="20"
              cy="32"
              r="18"
              fill={ORNAMENT_COLORS[i % ORNAMENT_COLORS.length]}
            />
            <path
              d="M3 29 Q20 39 37 29"
              fill="none"
              stroke="#fff"
              strokeOpacity="0.55"
              strokeWidth="3"
            />
            <ellipse
              cx="13"
              cy="25"
              rx="3.5"
              ry="6"
              fill="#fff"
              opacity="0.45"
              transform="rotate(-25 13 25)"
            />
          </svg>
        </span>
      ))}
    </div>
  );
}

function SongCard({
  song,
  onRemoved,
}: {
  song: Song;
  onRemoved: (id: string) => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const token = removeToken(song.id);

  async function remove() {
    const { data, errors } = await client.mutations.removeChristmasSong({
      id: song.id,
      editToken: token ?? "",
    });
    if (!data)
      throw new Error(errors?.[0]?.message ?? "Could not remove. Try again.");
    writeStorage(editKey(song.id), null);
    onRemoved(song.id);
  }

  return (
    <article className="card entry">
      <div className="entry-head">
        <h3>{song.name}</h3>
        <p className="meta">{dateFormat.format(new Date(song.addedAt))}</p>
        <div className="owner-actions">
          {token && !confirming && (
            <button
              type="button"
              className="link"
              onClick={() => setConfirming(true)}
            >
              Remove
            </button>
          )}
        </div>
        {confirming && (
          <>
            <p className="meta">
              This takes the song out of the Christmas Mix. You can add another
              one after.
            </p>
            <ConfirmWord
              word="remove"
              label="Remove song"
              danger
              onConfirm={remove}
              onCancel={() => setConfirming(false)}
            />
          </>
        )}
      </div>
      <iframe
        title={`${song.name}'s song: ${song.title} by ${song.artist}`}
        src={`https://open.spotify.com/embed/track/${song.trackId}?utm_source=generator&theme=0`}
        width="100%"
        height={152}
        frameBorder="0"
        allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
        loading="lazy"
      />
    </article>
  );
}

export default function Christmas() {
  const [songs, setSongs] = useState<Song[] | null>(null);
  const [playlistId, setPlaylistId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [link, setLink] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);

  const [admin, toggleAdmin] = useAdmin();
  const visits = useVisits();

  useEffect(() => {
    async function load() {
      const [list, mix] = await Promise.all([
        client.models.ChristmasSong.list({
          selectionSet: ["id", "name", "trackId", "title", "artist", "addedAt"],
          limit: 500,
        }),
        client.queries.christmasMix(),
      ]);
      if (list.errors?.length) throw new Error(list.errors[0].message);
      setSongs(
        [...list.data].sort((a, b) => b.addedAt.localeCompare(a.addedAt)),
      );
      setPlaylistId((current) => current ?? mix.data?.playlistId ?? null);
    }
    load().catch((err: unknown) => {
      console.error(err);
      setLoadError("Could not load the songs. Try refreshing.");
    });
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitError(null);
    setSubmitSuccess(null);
    setSubmitting(true);
    try {
      const { data, errors } = await client.mutations.submitChristmasSong({
        name,
        link,
      });
      if (!data)
        throw new Error(
          errors?.[0]?.message ?? "Something went wrong. Try again.",
        );
      const { editToken, playlistId: mixId, ...song } = data;
      writeStorage(editKey(song.id), editToken);
      setPlaylistId(mixId);
      setSongs((prev) => [song, ...(prev ?? [])]);
      setSubmitSuccess(
        `Added! "${song.title}" by ${song.artist} is now in the Christmas Mix.`,
      );
      setName("");
      setLink("");
    } catch (err: unknown) {
      setSubmitError(
        err instanceof Error ? err.message : "Something went wrong. Try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  const mixUrl = playlistId
    ? `https://open.spotify.com/playlist/${playlistId}`
    : null;

  return (
    <div className="page">
      <Ornaments />
      <header className="hero">
        <ChristmasTree />
        <h1>BIR Christmas Mix</h1>
        <p className="tagline">
          Everyone picks one Christmas song. They all land in one Christmas
          Mix.
        </p>
        <p className="stats">
          {songs && songs.length > 0 && (
            <span>{plural(songs.length, "song")} in the mix</span>
          )}
          {visits !== null && (
            <span>
              {countFormat.format(visits)} visit{visits === 1 ? "" : "s"}
            </span>
          )}
        </p>
      </header>

      <section className="card master">
        <div className="master-head">
          <h2>The Christmas Mix</h2>
          {mixUrl ? (
            <>
              <a className="btn" href={mixUrl} target="_blank" rel="noreferrer">
                Open in Spotify
              </a>
              <p className="note">
                <strong>Sign in to Spotify in this browser</strong> to use the
                player.
                <br />
                On phones it is unreliable, so use <em>Open in Spotify</em>.
              </p>
            </>
          ) : (
            <p className="note">
              {songs === null && !loadError
                ? "Loading…"
                : "No songs yet. Add the first one below and the mix starts."}
            </p>
          )}
        </div>
        {playlistId && (
          <iframe
            // Remounts when a song is added or removed so the player shows the change.
            key={`${playlistId}-${songs?.length ?? 0}`}
            title="BIR Christmas Mix"
            src={`https://open.spotify.com/embed/playlist/${playlistId}?utm_source=generator&theme=0`}
            width="100%"
            height={560}
            frameBorder="0"
            allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
            loading="lazy"
          />
        )}
      </section>

      <section className="card submit" id="submit">
        <h2>Add your Christmas song</h2>
        <p className="lede">
          One song each. It goes straight into the Christmas Mix, no invite
          needed.
        </p>
        <ol className="steps">
          <li>
            <strong>Find your song in Spotify.</strong>
          </li>
          <li>
            <strong>Copy its link.</strong> Tap the three dots, then{" "}
            <em>Share</em>, then <em>Copy Song Link</em>.
          </li>
          <li>
            <strong>Paste it below with your name</strong> and hit{" "}
            <em>Add my song</em>.
          </li>
        </ol>
        <form onSubmit={onSubmit}>
          <div className="row">
            <label>
              Your name
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={60}
                required
                autoComplete="name"
              />
            </label>
            <label>
              Song link
              <input
                value={link}
                onChange={(e) => setLink(e.target.value)}
                placeholder="https://open.spotify.com/track/..."
                required
                inputMode="url"
              />
            </label>
          </div>
          <p className="hint">
            An album link works too, as long as the album is just the one song.
          </p>
          {submitError && (
            <p className="alert error" role="alert">
              {submitError}
            </p>
          )}
          {submitSuccess && (
            <p className="alert success" role="status">
              {submitSuccess}
            </p>
          )}
          <button type="submit" disabled={submitting}>
            {submitting ? "Adding…" : "Add my song"}
          </button>
        </form>
      </section>

      <section className="entries">
        <div className="card-head">
          <h2>Everyone's songs</h2>
          {songs && <span className="count">{songs.length}</span>}
        </div>
        {loadError && <p className="alert error">{loadError}</p>}
        {!loadError && songs === null && <p className="muted">Loading…</p>}
        {songs?.length === 0 && (
          <p className="muted">No songs yet. Be the first.</p>
        )}
        <div className="grid">
          {songs?.map((song) => (
            <SongCard
              key={song.id}
              song={song}
              onRemoved={(id) =>
                setSongs((prev) => (prev ?? []).filter((s) => s.id !== id))
              }
            />
          ))}
        </div>
      </section>

      <footer>
        <p>
          Made for the BIR office. Not affiliated with Spotify.{" "}
          <button type="button" className="link" onClick={toggleAdmin}>
            {admin ? "Admin: on" : "Admin"}
          </button>
        </p>
      </footer>
    </div>
  );
}
