import type { IncomingMessage, ServerResponse } from 'node:http';
import { app, initializeApp } from '../src/server.js';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  await initializeApp();
  await app.ready();
  app.routing(req, res);
}
