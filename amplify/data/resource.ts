import { type ClientSchema, a, defineData } from '@aws-amplify/backend';
import { submitPlaylist } from '../submit-playlist/resource';
import { manageEntry } from '../manage-entry/resource';
import { siteStats } from '../site-stats/resource';
import { christmas } from '../christmas/resource';
import { quiz } from '../quiz/resource';

// Fields only the backend may read. "authenticated" users cannot exist (sign-up is disabled),
// so this effectively hides the field from everyone using the API.
const backendOnly = (allow: Parameters<Parameters<ReturnType<typeof a.string>['authorization']>[0]>[0]) => [
  allow.authenticated().to(['read']),
];

const schema = a.schema({
  Entry: a
    .model({
      name: a.string().required(),
      // Only present when the person opted into the digest. Nullable because Amplify rejects
      // field-level rules on required fields.
      email: a.email().authorization(backendOnly),
      // Secret handed to the submitting browser so it can delete/restore its own entry.
      editToken: a.string().authorization(backendOnly),
      // Spotify URIs of the entry's songs, recorded when they went into the master playlist so
      // delete/restore and the daily refresh can keep it in step. Public: the site uses them to
      // count the songs picked by more than one person. They are no secret (the playlists are
      // embedded on the page).
      trackUris: a.string().array(),
      playlistUrl: a.url().required(),
      playlistId: a.string().required(),
      // 0 until the playlist has been read (see syncedAt).
      trackCount: a.integer().required(),
      digestOptIn: a.boolean().required(),
      addedAt: a.datetime().required(),
      // Set once the songs are in the master playlist. Unset means we could not read the
      // playlist yet (no collaborator invite) and sync-pending keeps retrying.
      syncedAt: a.datetime(),
      // Why the last sync attempt refused the playlist (too many songs, empty...), if it did.
      syncError: a.string(),
      // Set when the owner deletes the entry. The record is kept so it can be restored.
      deletedAt: a.datetime(),
      // False only for entries created before edit tokens existed; they show a one-time "claim" link.
      claimed: a.boolean(),
    })
    // authenticated() is listed only so the field-level rules above are allowed; the user
    // pool is admin-create-only, so no authenticated user ever exists.
    .authorization((allow) => [allow.guest().to(['read']), allow.authenticated().to(['read'])]),

  // What the mutations hand back: the public fields of the entry, plus editToken on creation.
  SubmittedEntry: a.customType({
    id: a.string().required(),
    name: a.string().required(),
    playlistUrl: a.string().required(),
    playlistId: a.string().required(),
    trackCount: a.integer().required(),
    addedAt: a.string().required(),
    syncedAt: a.string(),
    syncError: a.string(),
    deletedAt: a.string(),
    claimed: a.boolean(),
    trackUris: a.string().array(),
    editToken: a.string(),
  }),

  SiteStats: a.customType({
    visits: a.integer().required(),
  }),

  // The only way to create an entry. The Lambda rate limits by IP, saves the Entry, then tries
  // to read the playlist and add its songs to the master playlist (see amplify/sync.ts).
  submitPlaylist: a
    .mutation()
    .arguments({
      name: a.string().required(),
      // Only collected when digestOptIn is true.
      email: a.string(),
      playlistUrl: a.string().required(),
      digestOptIn: a.boolean().required(),
    })
    .returns(a.ref('SubmittedEntry'))
    .authorization((allow) => [allow.guest()])
    .handler(a.handler.function(submitPlaylist)),

  // rename: anyone. sync: anyone (retries putting a pending entry's songs in the master playlist).
  // delete/restore: the editToken from submitPlaylist, or the admin key.
  // Delete removes the entry's songs from the master playlist; restore adds them back.
  // "claim" issues a token for an entry that predates tokens (no editToken needed, works once).
  manageEntry: a
    .mutation()
    .arguments({
      id: a.string().required(),
      editToken: a.string(),
      action: a.enum(['rename', 'delete', 'restore', 'claim', 'sync']),
      name: a.string(),
    })
    .returns(a.ref('SubmittedEntry'))
    .authorization((allow) => [allow.guest()])
    .handler(a.handler.function(manageEntry)),

  // The visit counter in the hero. recordVisit counts one visit and returns the total;
  // siteStats only reads it (for reloads within the same tab session).
  recordVisit: a
    .mutation()
    .returns(a.ref('SiteStats'))
    .authorization((allow) => [allow.guest()])
    .handler(a.handler.function(siteStats)),
  siteStats: a
    .query()
    .returns(a.ref('SiteStats'))
    .authorization((allow) => [allow.guest()])
    .handler(a.handler.function(siteStats)),

  // The Christmas version: one song per person, added straight to the Christmas playlist.
  ChristmasSong: a
    .model({
      name: a.string().required(),
      // Secret handed to the submitting browser so it can remove its own song.
      editToken: a.string().authorization(backendOnly),
      trackId: a.string().required(),
      title: a.string().required(),
      artist: a.string().required(),
      addedAt: a.datetime().required(),
    })
    .authorization((allow) => [allow.guest().to(['read']), allow.authenticated().to(['read'])]),

  SubmittedChristmasSong: a.customType({
    id: a.string().required(),
    name: a.string().required(),
    trackId: a.string().required(),
    title: a.string().required(),
    artist: a.string().required(),
    addedAt: a.string().required(),
    editToken: a.string().required(),
    // The Christmas playlist, so the page can show it straight after the first song.
    playlistId: a.string().required(),
  }),

  ChristmasMix: a.customType({
    // Null until the first song is submitted (that is when the playlist gets created).
    playlistId: a.string(),
  }),

  // Takes a Spotify song link (or the link of a one-song album), adds the song to the
  // Christmas playlist and saves the card. One song per name; no song twice.
  submitChristmasSong: a
    .mutation()
    .arguments({ name: a.string().required(), link: a.string().required() })
    .returns(a.ref('SubmittedChristmasSong'))
    .authorization((allow) => [allow.guest()])
    .handler(a.handler.function(christmas)),

  // Needs the editToken from submitChristmasSong, or the admin key. Returns the removed id.
  removeChristmasSong: a
    .mutation()
    .arguments({ id: a.string().required(), editToken: a.string().required() })
    .returns(a.string())
    .authorization((allow) => [allow.guest()])
    .handler(a.handler.function(christmas)),

  christmasMix: a
    .query()
    .returns(a.ref('ChristmasMix'))
    .authorization((allow) => [allow.guest()])
    .handler(a.handler.function(christmas)),

  // The quiz at /quiz. One Lambda serves all of these and answers each with JSON text (the
  // shapes are in amplify/quiz/types.ts). A game lives in one row of the RateLimitTable.

  // How many questions each round could supply right now (RoundCounts).
  quizInfo: a
    .query()
    .returns(a.json())
    .authorization((allow) => [allow.guest()])
    .handler(a.handler.function(quiz)),

  // The game as the asker may see it (QuizView). Every screen asks about once a second.
  quizState: a
    .query()
    .arguments({ code: a.string().required(), playerId: a.string(), token: a.string() })
    .returns(a.json())
    .authorization((allow) => [allow.guest()])
    .handler(a.handler.function(quiz)),

  // Starts a game with that many questions from each round and returns its code and the host
  // key (QuizCreated). With playerName the host is also added as a player.
  quizCreate: a
    .mutation()
    .arguments({
      xmas: a.integer().required(),
      mix: a.integer().required(),
      trivia: a.integer().required(),
      custom: a.integer().required(),
      seconds: a.integer().required(),
      // How long the leaderboard shows after each question; 0 waits for the host.
      boardSeconds: a.integer(),
      playerName: a.string(),
    })
    .returns(a.json())
    .authorization((allow) => [allow.guest()])
    .handler(a.handler.function(quiz)),

  // Returns the player's id and key (QuizJoined).
  quizJoin: a
    .mutation()
    .arguments({ code: a.string().required(), name: a.string().required() })
    .returns(a.json())
    .authorization((allow) => [allow.guest()])
    .handler(a.handler.function(quiz)),

  quizAnswer: a
    .mutation()
    .arguments({
      code: a.string().required(),
      playerId: a.string().required(),
      token: a.string().required(),
      question: a.integer().required(),
      choice: a.integer().required(),
    })
    .returns(a.json())
    .authorization((allow) => [allow.guest()])
    .handler(a.handler.function(quiz)),

  // Needs the host key from quizCreate. action: next (start, or go to the next question without
  // waiting for the leaderboard's time), reveal (stop the clock), end, kick (remove the player
  // in target). expect is the question
  // the host's screen is on, so a double click cannot skip one.
  quizHost: a
    .mutation()
    .arguments({
      code: a.string().required(),
      hostToken: a.string().required(),
      action: a.string().required(),
      expect: a.integer(),
      target: a.string(),
      playerId: a.string(),
      token: a.string(),
    })
    .returns(a.json())
    .authorization((allow) => [allow.guest()])
    .handler(a.handler.function(quiz)),

  // The admin's own questions. Needs the admin key. Without questions it lists them; with
  // questions (a list of CustomQuestion) it replaces them.
  quizAdmin: a
    .mutation()
    .arguments({ adminKey: a.string().required(), questions: a.json() })
    .returns(a.json())
    .authorization((allow) => [allow.guest()])
    .handler(a.handler.function(quiz)),
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: 'identityPool',
  },
});
