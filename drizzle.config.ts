import { defineConfig } from 'drizzle-kit';

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl || (!databaseUrl.startsWith('postgresql://') && !databaseUrl.startsWith('postgres://'))) {
  // SQLite 模式
  export default defineConfig({
    schema: './server/db/schema-sqlite.ts',
    out: './drizzle/sqlite',
    dialect: 'sqlite',
    dbCredentials: {
      url: './data/worldcup.sqlite',
    },
  });
} else {
  // PostgreSQL / Supabase 模式
  export default defineConfig({
    schema: './server/db/schema-pg.ts',
    out: './drizzle/pg',
    dialect: 'postgresql',
    dbCredentials: {
      url: databaseUrl,
    },
  });
}
