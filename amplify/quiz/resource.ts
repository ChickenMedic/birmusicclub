import { defineFunction, secret } from '@aws-amplify/backend';

// Serves the quiz at /quiz: creating and running a game, joining, answering, and the admin's
// own questions.
export const quiz = defineFunction({
  name: 'quiz',
  entry: './handler.ts',
  runtime: 22,
  timeoutSeconds: 30,
  // Same stack as the data API, like the other Lambdas, to avoid a circular dependency.
  resourceGroupName: 'data',
  environment: {
    // Only used to read song names from the master playlist for the Master Mix round.
    SPOTIFY_CLIENT_ID: secret('SPOTIFY_CLIENT_ID'),
    SPOTIFY_CLIENT_SECRET: secret('SPOTIFY_CLIENT_SECRET'),
    SPOTIFY_REFRESH_TOKEN: secret('SPOTIFY_REFRESH_TOKEN'),
    // Needed to add questions on the quiz admin page.
    ADMIN_KEY: secret('ADMIN_KEY'),
  },
});
