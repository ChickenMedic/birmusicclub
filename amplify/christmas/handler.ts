import { randomBytes, randomUUID } from 'node:crypto';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DeleteCommand, DynamoDBDocumentClient, GetCommand, PutCommand, ScanCommand } from '@aws-sdk/lib-dynamodb';
import { sameName } from '../../config';
import {
  addToPlaylist,
  describeWait,
  readOptionalSecret,
  refreshSpotifyToken,
  removeFromPlaylist,
  spotifyFetch,
  SpotifyRateLimitError,
} from '../spotify';
import { clientIp, enforceRateLimit } from '../submit-playlist/handler';

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));

// The Christmas playlist is created on Sam's Spotify account the first time someone submits a
// song. Its ID is kept in the rate-limit table (which doubles as a small key-value store); the
// row has no expiresAt, so the table's TTL never removes it.
const PLAYLIST_KEY = 'christmas#playlist';
const PLAYLIST_NAME = 'BIR Christmas Mix';
const PLAYLIST_DESCRIPTION = 'One Christmas song from everyone at BIR.';

type Song = { id: string; name: string; trackId: string; title: string; artist: string; addedAt: string; editToken?: string };
type Track = { id: string; title: string; artist: string };

type Event = {
  fieldName?: string;
  info?: { fieldName?: string };
  arguments: Record<string, unknown>;
  request: { headers: Record<string, string | undefined> };
};

// One Lambda for the three Christmas operations, told apart by the field name.
// Any Error thrown here reaches the browser as the GraphQL error message, so keep them readable.
export const handler = async (event: Event) => {
  const songTable = process.env.CHRISTMAS_TABLE_NAME;
  const kvTable = process.env.RATE_LIMIT_TABLE_NAME;
  if (!songTable || !kvTable) throw new Error('Server misconfiguration: table names are not set.');

  // Amplify's custom-operation resolver puts the field name at the top level of the event;
  // a direct AppSync invocation puts it under info.
  const fieldName = event.fieldName ?? event.info?.fieldName;
  try {
    switch (fieldName) {
      case 'christmasMix':
        return { playlistId: (await readPlaylistId(kvTable)) ?? null };
      case 'submitChristmasSong':
        await enforceRateLimit(kvTable, clientIp(event.request.headers));
        return await submit(songTable, kvTable, String(event.arguments.name ?? ''), String(event.arguments.link ?? ''));
      case 'removeChristmasSong':
        return await remove(songTable, kvTable, String(event.arguments.id ?? ''), String(event.arguments.editToken ?? ''));
      default:
        throw new Error('Unknown operation.');
    }
  } catch (err) {
    // Nothing here is retried later, so say when to try again.
    if (err instanceof SpotifyRateLimitError) {
      throw new Error(`Spotify is making this site wait ${describeWait(err.retryAfterSec)}. Try again after that.`);
    }
    throw err;
  }
};

async function submit(songTable: string, kvTable: string, rawName: string, rawLink: string) {
  const name = rawName.trim();
  if (name.length < 1 || name.length > 60) throw new Error('Please enter your name (up to 60 characters).');
  const link = parseSongLink(rawLink);

  const songs = await scanSongs(songTable);
  if (songs.some((s) => sameName(s.name, name))) {
    throw new Error(`${name} has already picked a song. It is one each, so remove that one first to swap.`);
  }

  const accessToken = await refreshSpotifyToken();
  const track = link.kind === 'track' ? await fetchTrack(accessToken, link.id) : await fetchSingleTrackAlbum(accessToken, link.id);
  const taken = songs.find((s) => s.trackId === track.id);
  if (taken) throw new Error(`${taken.name} already picked "${track.title}". Choose a different one.`);

  const playlistId = await ensurePlaylist(accessToken, kvTable);
  const now = new Date().toISOString();
  const editToken = randomBytes(16).toString('hex');
  const song: Song = { id: randomUUID(), name, trackId: track.id, title: track.title, artist: track.artist, addedAt: now };
  await ddb.send(
    new PutCommand({
      TableName: songTable,
      Item: { ...song, editToken, createdAt: now, updatedAt: now, __typename: 'ChristmasSong' },
    }),
  );
  try {
    await addToPlaylist(accessToken, playlistId, [trackUri(track.id)]);
  } catch (err) {
    // No card without the song in the playlist.
    await ddb.send(new DeleteCommand({ TableName: songTable, Key: { id: song.id } }));
    throw err;
  }
  return { ...song, editToken, playlistId };
}

async function remove(songTable: string, kvTable: string, id: string, editToken: string): Promise<string> {
  const current = (await ddb.send(new GetCommand({ TableName: songTable, Key: { id } }))).Item as Song | undefined;
  if (!current) return id;

  const adminKey = readOptionalSecret('ADMIN_KEY');
  const isAdmin = !!adminKey && editToken === adminKey;
  const isOwner = !!editToken && current.editToken === editToken;
  if (!isAdmin && !isOwner) throw new Error('Only the browser that added this song (or the admin) can remove it.');

  const playlistId = await readPlaylistId(kvTable);
  if (playlistId) await removeFromPlaylist(await refreshSpotifyToken(), playlistId, [trackUri(current.trackId)]);
  await ddb.send(new DeleteCommand({ TableName: songTable, Key: { id } }));
  return id;
}

const trackUri = (trackId: string) => `spotify:track:${trackId}`;

// Accepts a song link, a Spotify URI, or an album link. An album link copied from a song inside
// the album carries the song in its "highlight" parameter.
export function parseSongLink(input: string): { kind: 'track' | 'album'; id: string } {
  const trimmed = input.trim();
  const highlight = trimmed.match(/highlight=spotify(?::|%3A)track(?::|%3A)([A-Za-z0-9]{22})/i);
  if (highlight) return { kind: 'track', id: highlight[1] };
  const m = trimmed.match(/(?:open\.spotify\.com\/(?:[a-z-]+\/)?(track|album)\/|spotify:(track|album):)([A-Za-z0-9]{22})/);
  if (m) return { kind: (m[1] ?? m[2]) as 'track' | 'album', id: m[3] };
  if (/playlist[/:]/.test(trimmed)) {
    throw new Error('That is a playlist link. Paste the link of one song: in Spotify tap Share on the song, then Copy Song Link.');
  }
  throw new Error('That does not look like a Spotify song link. In Spotify tap Share on the song, then Copy Song Link.');
}

type SpotifyTrack = { id: string; name: string; artists: Array<{ name: string }> };
const toTrack = (t: SpotifyTrack): Track => ({ id: t.id, title: t.name, artist: t.artists.map((a) => a.name).join(', ') });

async function fetchTrack(accessToken: string, trackId: string): Promise<Track> {
  const res = await spotifyFetch(`https://api.spotify.com/v1/tracks/${trackId}`, { headers: { Authorization: `Bearer ${accessToken}` } });
  if (res.status === 400 || res.status === 404) throw new Error('Spotify could not find that song. Check the link and try again.');
  if (!res.ok) {
    console.error('Spotify track fetch failed', res.status, await res.text());
    throw new Error(`Spotify returned an error while looking up that song (${res.status}). Try again in a minute.`);
  }
  return toTrack((await res.json()) as SpotifyTrack);
}

// An album link only works when the album is a single, since everyone gets one song.
async function fetchSingleTrackAlbum(accessToken: string, albumId: string): Promise<Track> {
  const res = await spotifyFetch(`https://api.spotify.com/v1/albums/${albumId}`, { headers: { Authorization: `Bearer ${accessToken}` } });
  if (res.status === 400 || res.status === 404) throw new Error('Spotify could not find that album. Check the link and try again.');
  if (!res.ok) {
    console.error('Spotify album fetch failed', res.status, await res.text());
    throw new Error(`Spotify returned an error while looking up that album (${res.status}). Try again in a minute.`);
  }
  const album = (await res.json()) as { name: string; total_tracks: number; tracks: { items: SpotifyTrack[] } };
  if (album.total_tracks !== 1 || album.tracks.items.length !== 1) {
    throw new Error(
      `"${album.name}" is an album with ${album.total_tracks} songs. Open the one song you want in Spotify, tap Share, then Copy Song Link, and paste that.`,
    );
  }
  return toTrack(album.tracks.items[0]);
}

async function readPlaylistId(kvTable: string): Promise<string | undefined> {
  const item = (await ddb.send(new GetCommand({ TableName: kvTable, Key: { pk: PLAYLIST_KEY } }))).Item;
  return item?.playlistId as string | undefined;
}

async function ensurePlaylist(accessToken: string, kvTable: string): Promise<string> {
  const existing = await readPlaylistId(kvTable);
  if (existing) return existing;
  const res = await spotifyFetch('https://api.spotify.com/v1/me/playlists', {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: PLAYLIST_NAME, description: PLAYLIST_DESCRIPTION, public: true }),
  });
  if (!res.ok) {
    console.error('Spotify create playlist failed', res.status, await res.text());
    throw new Error(`Spotify returned an error while creating the Christmas playlist (${res.status}). Try again in a minute.`);
  }
  const { id } = (await res.json()) as { id: string };
  await ddb.send(new PutCommand({ TableName: kvTable, Item: { pk: PLAYLIST_KEY, playlistId: id } }));
  return id;
}

async function scanSongs(songTable: string): Promise<Song[]> {
  const songs: Song[] = [];
  let startKey: Record<string, unknown> | undefined;
  do {
    const page = await ddb.send(
      new ScanCommand({
        TableName: songTable,
        ProjectionExpression: 'id, #name, trackId, title',
        ExpressionAttributeNames: { '#name': 'name' },
        ExclusiveStartKey: startKey,
      }),
    );
    songs.push(...((page.Items ?? []) as Song[]));
    startKey = page.LastEvaluatedKey;
  } while (startKey);
  return songs;
}
