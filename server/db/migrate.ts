import { getDb, isPostgres } from './index.js';
import path from 'path';
import { mkdirSync } from 'fs';
import { sql } from 'drizzle-orm';

export async function initDatabase() {
  const db = getDb();

  if (isPostgres()) {
    // PostgreSQL: 使用 drizzle-orm 执行建表语句
    console.log('[db] PostgreSQL mode - creating tables if not exist...');

    const pgCreateTableStatements = [
      `CREATE TABLE IF NOT EXISTS world_cup_years (year INTEGER PRIMARY KEY, host TEXT NOT NULL, champion_team_id TEXT, data_status TEXT NOT NULL DEFAULT 'draft', updated_at TEXT NOT NULL)`,
      `CREATE TABLE IF NOT EXISTS teams (id TEXT PRIMARY KEY, year INTEGER NOT NULL REFERENCES world_cup_years(year), name_cn TEXT NOT NULL, name_en TEXT NOT NULL, confederation TEXT, group_name TEXT, fifa_rank INTEGER, world_cup_appearances INTEGER, is_champion INTEGER NOT NULL DEFAULT 0, strength INTEGER NOT NULL DEFAULT 50, style TEXT, data_status TEXT NOT NULL DEFAULT '待补充', updated_at TEXT NOT NULL)`,
      `CREATE TABLE IF NOT EXISTS players (id TEXT PRIMARY KEY, team_id TEXT NOT NULL REFERENCES teams(id), name TEXT NOT NULL, name_cn TEXT, position TEXT NOT NULL, goals INTEGER NOT NULL DEFAULT 0, assists INTEGER NOT NULL DEFAULT 0, appearances INTEGER, attack DOUBLE PRECISION NOT NULL DEFAULT 50, creativity DOUBLE PRECISION NOT NULL DEFAULT 50, defense DOUBLE PRECISION NOT NULL DEFAULT 50, speed DOUBLE PRECISION NOT NULL DEFAULT 50, stamina DOUBLE PRECISION NOT NULL DEFAULT 50, consistency DOUBLE PRECISION NOT NULL DEFAULT 50, note TEXT, updated_at TEXT NOT NULL)`,
      `CREATE TABLE IF NOT EXISTS matches (id TEXT PRIMARY KEY, year INTEGER NOT NULL REFERENCES world_cup_years(year), stage TEXT NOT NULL, kickoff_beijing TEXT NOT NULL, home_team_id TEXT NOT NULL REFERENCES teams(id), away_team_id TEXT NOT NULL REFERENCES teams(id), home_slot TEXT, away_slot TEXT, home_score INTEGER, away_score INTEGER, winner_team_id TEXT, winner_slot TEXT, venue TEXT, data_status TEXT NOT NULL DEFAULT '待补充', updated_at TEXT NOT NULL)`,
      `CREATE TABLE IF NOT EXISTS goalkeeper_stats (id TEXT PRIMARY KEY, team_id TEXT NOT NULL REFERENCES teams(id), player_name TEXT NOT NULL, saves INTEGER NOT NULL DEFAULT 0, goals_conceded INTEGER NOT NULL DEFAULT 0, clean_sheets INTEGER NOT NULL DEFAULT 0, save_rate DOUBLE PRECISION, updated_at TEXT NOT NULL)`,
      `CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE, role TEXT NOT NULL DEFAULT 'user', password_hash TEXT NOT NULL, salt TEXT NOT NULL, created_at TEXT NOT NULL)`,
      `CREATE TABLE IF NOT EXISTS daily_predictions (user_id TEXT NOT NULL REFERENCES users(id), match_id TEXT NOT NULL REFERENCES matches(id), predicted_home_score INTEGER, predicted_away_score INTEGER, updated_at TEXT NOT NULL, actual_home_score INTEGER, actual_away_score INTEGER, result_status TEXT DEFAULT '未结算', PRIMARY KEY (user_id, match_id))`,
      `CREATE TABLE IF NOT EXISTS daily_prediction_analyses (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, match_id TEXT NOT NULL, analysis_json TEXT NOT NULL, created_at TEXT NOT NULL)`,
      `CREATE TABLE IF NOT EXISTS daily_analysis_usage (user_id TEXT NOT NULL REFERENCES users(id), date TEXT NOT NULL, used INTEGER NOT NULL DEFAULT 0, "limit" INTEGER NOT NULL DEFAULT 20, PRIMARY KEY (user_id, date))`,
      `CREATE TABLE IF NOT EXISTS champion_predictions (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), date TEXT NOT NULL, champion_team_id TEXT NOT NULL REFERENCES teams(id), strategy TEXT NOT NULL DEFAULT 'balanced', prediction_json TEXT NOT NULL, updated_at TEXT NOT NULL, UNIQUE (user_id, date))`,
      `CREATE TABLE IF NOT EXISTS match_result_updates (match_id TEXT PRIMARY KEY REFERENCES matches(id), home_score INTEGER, away_score INTEGER, winner_team_id TEXT, status TEXT NOT NULL DEFAULT '未进行', updated_at TEXT NOT NULL)`,
      `CREATE TABLE IF NOT EXISTS player_cache (id TEXT PRIMARY KEY, year INTEGER NOT NULL, source TEXT NOT NULL, data_json TEXT NOT NULL, updated_at TEXT NOT NULL)`,
      `CREATE TABLE IF NOT EXISTS fifa_ranking_cache (id TEXT PRIMARY KEY, rank INTEGER NOT NULL, team_name_en TEXT NOT NULL, confederation TEXT, total_points DOUBLE PRECISION, decimal_total_points DOUBLE PRECISION, ranking_movement INTEGER DEFAULT 0, prev_rank INTEGER, matches INTEGER, pub_date TEXT, updated_at TEXT NOT NULL)`,
      `CREATE TABLE IF NOT EXISTS player_chinese_name_cache (name_en TEXT PRIMARY KEY, name_cn TEXT NOT NULL, source TEXT NOT NULL DEFAULT 'wikipedia', updated_at TEXT NOT NULL)`,
    ];

    const pgCreateIndexStatements = [
      `CREATE INDEX IF NOT EXISTS idx_teams_year ON teams(year)`,
      `CREATE INDEX IF NOT EXISTS idx_matches_year_stage ON matches(year, stage)`,
      `CREATE INDEX IF NOT EXISTS idx_players_team ON players(team_id)`,
      `CREATE INDEX IF NOT EXISTS idx_goalkeeper_stats_team ON goalkeeper_stats(team_id)`,
    ];

    // 禁用 RLS（Supabase 默认启用）
    const disableRlsStatements = [
      `ALTER TABLE world_cup_years DISABLE ROW LEVEL SECURITY`,
      `ALTER TABLE teams DISABLE ROW LEVEL SECURITY`,
      `ALTER TABLE players DISABLE ROW LEVEL SECURITY`,
      `ALTER TABLE matches DISABLE ROW LEVEL SECURITY`,
      `ALTER TABLE goalkeeper_stats DISABLE ROW LEVEL SECURITY`,
      `ALTER TABLE users DISABLE ROW LEVEL SECURITY`,
      `ALTER TABLE daily_predictions DISABLE ROW LEVEL SECURITY`,
      `ALTER TABLE daily_prediction_analyses DISABLE ROW LEVEL SECURITY`,
      `ALTER TABLE daily_analysis_usage DISABLE ROW LEVEL SECURITY`,
      `ALTER TABLE champion_predictions DISABLE ROW LEVEL SECURITY`,
      `ALTER TABLE match_result_updates DISABLE ROW LEVEL SECURITY`,
      `ALTER TABLE player_cache DISABLE ROW LEVEL SECURITY`,
      `ALTER TABLE fifa_ranking_cache DISABLE ROW LEVEL SECURITY`,
      `ALTER TABLE player_chinese_name_cache DISABLE ROW LEVEL SECURITY`,
    ];

    for (const stmt of pgCreateTableStatements) {
      await (db as any).execute(sql.raw(stmt));
    }
    for (const stmt of pgCreateIndexStatements) {
      await (db as any).execute(sql.raw(stmt));
    }
    // 禁用 RLS（忽略错误，可能已经禁用）
    for (const stmt of disableRlsStatements) {
      try {
        await (db as any).execute(sql.raw(stmt));
      } catch {
        // 忽略 RLS 禁用错误
      }
    }

    console.log('[db] PostgreSQL tables created/verified');
    return;
  }

  // SQLite: 直接创建表（如果不存在）
  const sqlite = (db as any).$client;
  if (!sqlite) {
    throw new Error('[db] Failed to access underlying SQLite client');
  }

  const createTableStatements = [
    `CREATE TABLE IF NOT EXISTS world_cup_years (year INTEGER PRIMARY KEY, host TEXT NOT NULL, champion_team_id TEXT, data_status TEXT NOT NULL DEFAULT 'draft', updated_at TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS teams (id TEXT PRIMARY KEY, year INTEGER NOT NULL REFERENCES world_cup_years(year), name_cn TEXT NOT NULL, name_en TEXT NOT NULL, confederation TEXT, group_name TEXT, fifa_rank INTEGER, world_cup_appearances INTEGER, is_champion INTEGER NOT NULL DEFAULT 0, strength INTEGER NOT NULL DEFAULT 50, style TEXT, data_status TEXT NOT NULL DEFAULT '待补充', updated_at TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS players (id TEXT PRIMARY KEY, team_id TEXT NOT NULL REFERENCES teams(id), name TEXT NOT NULL, name_cn TEXT, position TEXT NOT NULL, goals INTEGER NOT NULL DEFAULT 0, assists INTEGER NOT NULL DEFAULT 0, appearances INTEGER, attack REAL NOT NULL DEFAULT 50, creativity REAL NOT NULL DEFAULT 50, defense REAL NOT NULL DEFAULT 50, speed REAL NOT NULL DEFAULT 50, stamina REAL NOT NULL DEFAULT 50, consistency REAL NOT NULL DEFAULT 50, note TEXT, updated_at TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS matches (id TEXT PRIMARY KEY, year INTEGER NOT NULL REFERENCES world_cup_years(year), stage TEXT NOT NULL, kickoff_beijing TEXT NOT NULL, home_team_id TEXT NOT NULL REFERENCES teams(id), away_team_id TEXT NOT NULL REFERENCES teams(id), home_slot TEXT, away_slot TEXT, home_score INTEGER, away_score INTEGER, winner_team_id TEXT, winner_slot TEXT, venue TEXT, data_status TEXT NOT NULL DEFAULT '待补充', updated_at TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS goalkeeper_stats (id TEXT PRIMARY KEY, team_id TEXT NOT NULL REFERENCES teams(id), player_name TEXT NOT NULL, saves INTEGER NOT NULL DEFAULT 0, goals_conceded INTEGER NOT NULL DEFAULT 0, clean_sheets INTEGER NOT NULL DEFAULT 0, save_rate REAL, updated_at TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE, role TEXT NOT NULL DEFAULT 'user', password_hash TEXT NOT NULL, salt TEXT NOT NULL, created_at TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS daily_predictions (user_id TEXT NOT NULL REFERENCES users(id), match_id TEXT NOT NULL REFERENCES matches(id), predicted_home_score INTEGER, predicted_away_score INTEGER, updated_at TEXT NOT NULL, actual_home_score INTEGER, actual_away_score INTEGER, result_status TEXT DEFAULT '未结算', PRIMARY KEY (user_id, match_id))`,
    `CREATE TABLE IF NOT EXISTS daily_prediction_analyses (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, match_id TEXT NOT NULL, analysis_json TEXT NOT NULL, created_at TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS daily_analysis_usage (user_id TEXT NOT NULL REFERENCES users(id), date TEXT NOT NULL, used INTEGER NOT NULL DEFAULT 0, "limit" INTEGER NOT NULL DEFAULT 20, PRIMARY KEY (user_id, date))`,
    `CREATE TABLE IF NOT EXISTS champion_predictions (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), date TEXT NOT NULL, champion_team_id TEXT NOT NULL REFERENCES teams(id), strategy TEXT NOT NULL DEFAULT 'balanced', prediction_json TEXT NOT NULL, updated_at TEXT NOT NULL, UNIQUE (user_id, date))`,
    `CREATE TABLE IF NOT EXISTS match_result_updates (match_id TEXT PRIMARY KEY REFERENCES matches(id), home_score INTEGER, away_score INTEGER, winner_team_id TEXT, status TEXT NOT NULL DEFAULT '未进行', updated_at TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS player_cache (id TEXT PRIMARY KEY, year INTEGER NOT NULL, source TEXT NOT NULL, data_json TEXT NOT NULL, updated_at TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS fifa_ranking_cache (id TEXT PRIMARY KEY, rank INTEGER NOT NULL, team_name_en TEXT NOT NULL, confederation TEXT, total_points REAL, decimal_total_points REAL, ranking_movement INTEGER DEFAULT 0, prev_rank INTEGER, matches INTEGER, pub_date TEXT, updated_at TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS player_chinese_name_cache (name_en TEXT PRIMARY KEY, name_cn TEXT NOT NULL, source TEXT NOT NULL DEFAULT 'wikipedia', updated_at TEXT NOT NULL)`,
  ];

  const createIndexStatements = [
    `CREATE INDEX IF NOT EXISTS idx_teams_year ON teams(year)`,
    `CREATE INDEX IF NOT EXISTS idx_matches_year_stage ON matches(year, stage)`,
    `CREATE INDEX IF NOT EXISTS idx_players_team ON players(team_id)`,
    `CREATE INDEX IF NOT EXISTS idx_goalkeeper_stats_team ON goalkeeper_stats(team_id)`,
  ];

  for (const stmt of createTableStatements) {
    sqlite.exec(stmt);
  }
  for (const stmt of createIndexStatements) {
    sqlite.exec(stmt);
  }

  console.log('[db] SQLite tables created/verified');
}
