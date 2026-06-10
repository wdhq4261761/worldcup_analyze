import { defineConfig } from 'drizzle-kit';

const databaseUrl = process.env.DATABASE_URL;
const isPg = databaseUrl && (databaseUrl.startsWith('postgresql://') || databaseUrl.startsWith('postgres://'));

export default defineConfig(
  isPg
    ? {
        schema: './server/db/schema-pg.ts',
        out: './drizzle/pg',
        dialect: 'postgresql',
        dbCredentials: {
          url: databaseUrl,
        },
      }
    : {
        schema: './server/db/schema-sqlite.ts',
        out: './drizzle/sqlite',
        dialect: 'sqlite',
        dbCredentials: {
          url: './data/worldcup.sqlite',
        },
      },
);
