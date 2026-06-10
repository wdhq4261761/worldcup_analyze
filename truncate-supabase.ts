import { getDb, isPostgres } from './server/db/index.js';
import { sql } from 'drizzle-orm';

async function main() {
  const db = getDb();
  try {
    await (db as any).execute(sql`TRUNCATE TABLE world_cup_years, teams, players, matches, goalkeeper_stats, users, daily_predictions, daily_prediction_analyses, daily_analysis_usage, champion_predictions, match_result_updates, player_cache CASCADE`);
    console.log('Tables truncated');
  } catch (err: any) {
    console.error('Truncate failed:', err.message || err);
  }
  process.exit(0);
}

main();
