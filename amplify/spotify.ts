// Spotify helpers shared by the Lambdas. Credentials come from the function's environment
// (Amplify secrets resolved at runtime).
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb';
import { MASTER_PLAYLIST_ID, SPOTIFY_OWNER_NAME } from '../config';

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));

const SPOTIFY_RETRY_BUDGET_MS = 20_000;
const MAX_ITEMS_PER_REQUEST = 100;

// Amplify resolves secret() values from SSM Parameter Store when the function starts. If a
// parameter is missing it leaves this placeholder in the env var instead of failing, so treat it
// as unset and say which secrets are missing rather than sending garbage to Spotify.
const SSM_PLACEHOLDER = '<value will be resolved during runtime>';

// An optional secret: undefined when it is not configured (or Amplify left its placeholder).
export function readOptionalSecret(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value && value !== SSM_PLACEHOLDER ? value : undefined;
}

function readSecrets(names: string[]): string[] {
  const values = names.map((n) => process.env[n]?.trim());
  const missing = names.filter((_, i) => !values[i] || values[i] === SSM_PLACEHOLDER);
  if (missing.length > 0) {
    console.error('Spotify secrets missing from SSM', missing, 'config:', process.env.AMPLIFY_SSM_ENV_CONFIG);
    throw new Error(`Server misconfiguration: Spotify secrets not found in Amplify (${missing.join(', ')}). Add them under Hosting > Secrets for this app and branch, then redeploy.`);
  }
  return values as string[];
}

// Every Spotify call starts here, so this is where a recorded back-off stops us before we ask.
export async function refreshSpotifyToken(): Promise<string> {
  await assertNotPaused();
  const [clientId, clientSecret, refreshToken] = readSecrets(['SPOTIFY_CLIENT_ID', 'SPOTIFY_CLIENT_SECRET', 'SPOTIFY_REFRESH_TOKEN']);

  const res = await spotifyFetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      Authorization: 'Basic ' + Buffer.from(`${clientId}:${clientSecret}`).toString('base64'),
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refreshToken }),
  });
  if (!res.ok) {
    console.error('Spotify token refresh failed', res.status, await res.text());
    throw new Error('Server misconfiguration: could not sign in to Spotify.');
  }
  const body = (await res.json()) as { access_token: string };
  return body.access_token;
}

export type PlaylistItems = {
  total: number;
  items: Array<{ is_local: boolean; item: { uri: string; type: string } | null }>;
};

// Thrown when Spotify refuses to show us a playlist, which for this development-mode app means
// its account has not been invited to collaborate on it yet.
export class PlaylistUnreadableError extends Error {
  constructor() {
    super(
      `Spotify won't let this site read that playlist yet. Open it in Spotify, tap the three dots, choose Invite collaborators, and send the invite link to ${SPOTIFY_OWNER_NAME}.`,
    );
    this.name = 'PlaylistUnreadableError';
  }
}

// Reads a playlist's items. Only works for playlists the app's account owns or collaborates on.
export async function fetchPlaylistItems(accessToken: string, playlistId: string): Promise<PlaylistItems> {
  const params = new URLSearchParams({ fields: 'total,items(is_local,item(uri,type))', limit: '50' });
  const res = await spotifyFetch(`https://api.spotify.com/v1/playlists/${playlistId}/items?${params}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (res.status === 403 || res.status === 404) throw new PlaylistUnreadableError();
  if (!res.ok) {
    console.error('Spotify playlist fetch failed', res.status, await res.text());
    throw new Error('Spotify returned an error while reading that playlist. Try again in a minute.');
  }
  return (await res.json()) as PlaylistItems;
}

// The URIs that can be added to another playlist (no local files).
export function addableUris(items: PlaylistItems): string[] {
  return items.items
    .filter((i) => !i.is_local && i.item && (i.item.type === 'track' || i.item.type === 'episode'))
    .map((i) => i.item!.uri);
}

// Each song is inserted at a random position so the playlist stays shuffled as it grows,
// instead of new submissions piling up at the end.
export async function addToPlaylist(accessToken: string, playlistId: string, uris: string[]): Promise<void> {
  let total = await playlistLength(accessToken, playlistId);
  for (const uri of uris) {
    const position = Math.floor(Math.random() * (total + 1));
    const res = await spotifyFetch(`https://api.spotify.com/v1/playlists/${playlistId}/items`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ uris: [uri], position }),
    });
    if (!res.ok) {
      console.error('Spotify add to playlist failed', playlistId, res.status, await res.text());
      throw new Error('Spotify returned an error while adding songs to the playlist. Try again in a minute.');
    }
    total++;
  }
}

async function playlistLength(accessToken: string, playlistId: string): Promise<number> {
  const res = await spotifyFetch(`https://api.spotify.com/v1/playlists/${playlistId}/items?limit=1&fields=total`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    console.error('Spotify playlist length failed', playlistId, res.status, await res.text());
    throw new Error('Spotify returned an error while reading the playlist. Try again in a minute.');
  }
  return ((await res.json()) as { total: number }).total;
}

export async function removeFromPlaylist(accessToken: string, playlistId: string, uris: string[]): Promise<void> {
  for (const chunk of chunks(uris)) {
    const res = await spotifyFetch(`https://api.spotify.com/v1/playlists/${playlistId}/items`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: chunk.map((uri) => ({ uri })) }),
    });
    if (!res.ok) {
      console.error('Spotify remove from playlist failed', playlistId, res.status, await res.text());
      throw new Error('Spotify returned an error while removing songs from the playlist. Try again in a minute.');
    }
  }
}

export const addToMasterPlaylist = (accessToken: string, uris: string[]) => addToPlaylist(accessToken, MASTER_PLAYLIST_ID, uris);
export const removeFromMasterPlaylist = (accessToken: string, uris: string[]) => removeFromPlaylist(accessToken, MASTER_PLAYLIST_ID, uris);

// Thrown when Spotify tells us to back off for longer than we are willing to wait. Calling again
// before the wait is over can make Spotify extend it, so callers should stop, not move on.
export class SpotifyRateLimitError extends Error {
  constructor(public readonly retryAfterSec: number) {
    super(`Spotify has paused updates for ${describeWait(retryAfterSec)}. Song changes will be picked up automatically after that.`);
    this.name = 'SpotifyRateLimitError';
  }
}

export function describeWait(sec: number): string {
  if (sec < 90) return 'a minute';
  const min = Math.round(sec / 60);
  if (min < 90) return `about ${min} minutes`;
  return `about ${Math.round(min / 60)} hours`;
}

// fetch that honours Retry-After on 429 within a fixed time budget, then gives up with a clear message.
export async function spotifyFetch(url: string, init: RequestInit): Promise<Response> {
  const deadline = Date.now() + SPOTIFY_RETRY_BUDGET_MS;
  for (;;) {
    const res = await fetch(url, init);
    if (res.status !== 429) return res;
    const retryAfterSec = Number(res.headers.get('retry-after') ?? '1') || 1;
    const waitMs = retryAfterSec * 1000;
    if (Date.now() + waitMs > deadline) {
      await recordPause(retryAfterSec);
      throw new SpotifyRateLimitError(retryAfterSec);
    }
    await new Promise((r) => setTimeout(r, waitMs));
  }
}

// When Spotify asks for a long back-off we remember when it ends (in the shared RateLimitTable),
// so no Lambda calls Spotify again before then. Asking during a back-off can extend it.
const PAUSE_KEY = 'spotify-pause';

async function assertNotPaused(): Promise<void> {
  const tableName = process.env.RATE_LIMIT_TABLE_NAME;
  if (!tableName) return;
  const item = (await ddb.send(new GetCommand({ TableName: tableName, Key: { pk: PAUSE_KEY } }))).Item;
  const remainingSec = Math.ceil((item?.until as number | undefined ?? 0) - Date.now() / 1000);
  if (remainingSec > 0) throw new SpotifyRateLimitError(remainingSec);
}

async function recordPause(retryAfterSec: number): Promise<void> {
  const tableName = process.env.RATE_LIMIT_TABLE_NAME;
  if (!tableName) return;
  const until = Math.ceil(Date.now() / 1000) + retryAfterSec;
  try {
    await ddb.send(new PutCommand({ TableName: tableName, Item: { pk: PAUSE_KEY, until, expiresAt: until + 3600 } }));
  } catch (err) {
    console.error('Could not record the Spotify pause', err);
  }
}

function chunks(items: string[]): string[][] {
  const out: string[][] = [];
  for (let i = 0; i < items.length; i += MAX_ITEMS_PER_REQUEST) out.push(items.slice(i, i + MAX_ITEMS_PER_REQUEST));
  return out;
}
