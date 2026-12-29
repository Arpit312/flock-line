export default async function handler(req: any, res: any) {
  const { app, initializeApp } = await import('../backend/dist/server.js');
  await initializeApp();
  return app(req, res);
}
