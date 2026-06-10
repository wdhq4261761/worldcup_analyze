import { getDb, isPostgres } from './server/db/index.js';
import { sql } from 'drizzle-orm';

async function main() {
  const db = getDb();
  console.log('isPostgres:', isPostgres());
  try {
    const result = await (db as any).execute(sql`SELECT 1 as test`);
    console.log('Connection successful:', JSON.stringify(result));
  } catch (err: any) {
    console.error('Connection failed:', err.message || err);
  }
  process.exit(0);
}

main();
