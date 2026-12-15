// Vercel function: every request is rewritten here (see vercel.json) and handed
// to the Nest app compiled by `nest build`. The app is created once per instance.
import { createApp } from '../dist/app.factory.js';

let server;

export default async function handler(req, res) {
  server ??= createApp()
    .then(async (app) => {
      await app.init();
      return app.getHttpAdapter().getInstance();
    })
    .catch((e) => {
      server = undefined;
      console.error('API init failed', e);
      throw e;
    });
  (await server)(req, res);
}
