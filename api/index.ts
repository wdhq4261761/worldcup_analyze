/**
 * Vercel deploy entry handler, for serverless deployment
 */
import type { VercelRequest, VercelResponse } from '@vercel/node';
import app from '../server/app.js';
import { initDatabase } from '../server/db/migrate.js';
import { seedDatabase } from '../server/db/seed.js';
import { refreshFromDatabase } from '../server/data/worldcupData.js';

let initialized = false;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!initialized) {
    await initDatabase();
    await seedDatabase();
    await refreshFromDatabase();
    initialized = true;
  }
  return app(req, res);
}
