import { defineFunction, secret } from '@aws-amplify/backend';

// Serves the Christmas version: submitChristmasSong, removeChristmasSong and christmasMix.
export const christmas = defineFunction({
  name: 'christmas',
  entry: './handler.ts',
  runtime: 22,
  timeoutSeconds: 30,
  // Same stack as the data API, like the other Lambdas, to avoid a circular dependency.
  resourceGroupName: 'data',
  environment: {
    SPOTIFY_CLIENT_ID: secret('SPOTIFY_CLIENT_ID'),
    SPOTIFY_CLIENT_SECRET: secret('SPOTIFY_CLIENT_SECRET'),
    SPOTIFY_REFRESH_TOKEN: secret('SPOTIFY_REFRESH_TOKEN'),
    // Optional. Lets the admin remove anyone's song.
    ADMIN_KEY: secret('ADMIN_KEY'),
  },
});
