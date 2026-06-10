import { sqliteTable, text, integer, real, primaryKey, uniqueIndex, index } from 'drizzle-orm/sqlite-core';

export const worldCupYears = sqliteTable('world_cup_years', {
  year: integer('year').primaryKey(),
  host: text('host').notNull(),
  championTeamId: text('champion_team_id'),
  dataStatus: text('data_status').notNull().default('draft'),
  updatedAt: text('updated_at').notNull(),
});

export const teams = sqliteTable('teams', {
  id: text('id').primaryKey(),
  year: integer('year').notNull().references(() => worldCupYears.year),
  nameCn: text('name_cn').notNull(),
  nameEn: text('name_en').notNull(),
  confederation: text('confederation'),
  groupName: text('group_name'),
  fifaRank: integer('fifa_rank'),
  worldCupAppearances: integer('world_cup_appearances'),
  isChampion: integer('is_champion').notNull().default(0),
  strength: integer('strength').notNull().default(50),
  style: text('style'),
  dataStatus: text('data_status').notNull().default('待补充'),
  updatedAt: text('updated_at').notNull(),
}, (table) => [
  index('idx_teams_year').on(table.year),
]);

export const players = sqliteTable('players', {
  id: text('id').primaryKey(),
  teamId: text('team_id').notNull().references(() => teams.id),
  name: text('name').notNull(),
  nameCn: text('name_cn'),
  position: text('position').notNull(),
  goals: integer('goals').notNull().default(0),
  assists: integer('assists').notNull().default(0),
  appearances: integer('appearances'),
  attack: real('attack').notNull().default(50),
  creativity: real('creativity').notNull().default(50),
  defense: real('defense').notNull().default(50),
  speed: real('speed').notNull().default(50),
  stamina: real('stamina').notNull().default(50),
  consistency: real('consistency').notNull().default(50),
  note: text('note'),
  updatedAt: text('updated_at').notNull(),
}, (table) => [
  index('idx_players_team').on(table.teamId),
]);

export const matches = sqliteTable('matches', {
  id: text('id').primaryKey(),
  year: integer('year').notNull().references(() => worldCupYears.year),
  stage: text('stage').notNull(),
  kickoffBeijing: text('kickoff_beijing').notNull(),
  homeTeamId: text('home_team_id').notNull().references(() => teams.id),
  awayTeamId: text('away_team_id').notNull().references(() => teams.id),
  homeSlot: text('home_slot'),
  awaySlot: text('away_slot'),
  homeScore: integer('home_score'),
  awayScore: integer('away_score'),
  winnerTeamId: text('winner_team_id'),
  winnerSlot: text('winner_slot'),
  venue: text('venue'),
  dataStatus: text('data_status').notNull().default('待补充'),
  updatedAt: text('updated_at').notNull(),
}, (table) => [
  index('idx_matches_year_stage').on(table.year, table.stage),
]);

export const goalkeeperStats = sqliteTable('goalkeeper_stats', {
  id: text('id').primaryKey(),
  teamId: text('team_id').notNull().references(() => teams.id),
  playerName: text('player_name').notNull(),
  saves: integer('saves').notNull().default(0),
  goalsConceded: integer('goals_conceded').notNull().default(0),
  cleanSheets: integer('clean_sheets').notNull().default(0),
  saveRate: real('save_rate'),
  updatedAt: text('updated_at').notNull(),
}, (table) => [
  index('idx_goalkeeper_stats_team').on(table.teamId),
]);

export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  username: text('username').notNull().unique(),
  role: text('role').notNull().default('user'),
  passwordHash: text('password_hash').notNull(),
  salt: text('salt').notNull(),
  createdAt: text('created_at').notNull(),
});

export const dailyPredictions = sqliteTable('daily_predictions', {
  userId: text('user_id').notNull().references(() => users.id),
  matchId: text('match_id').notNull().references(() => matches.id),
  predictedHomeScore: integer('predicted_home_score'),
  predictedAwayScore: integer('predicted_away_score'),
  updatedAt: text('updated_at').notNull(),
  actualHomeScore: integer('actual_home_score'),
  actualAwayScore: integer('actual_away_score'),
  resultStatus: text('result_status').default('未结算'),
}, (table) => [
  primaryKey({ columns: [table.userId, table.matchId] }),
]);

export const dailyPredictionAnalyses = sqliteTable('daily_prediction_analyses', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  matchId: text('match_id').notNull(),
  analysisJson: text('analysis_json').notNull(),
  createdAt: text('created_at').notNull(),
});

export const dailyAnalysisUsage = sqliteTable('daily_analysis_usage', {
  userId: text('user_id').notNull().references(() => users.id),
  date: text('date').notNull(),
  used: integer('used').notNull().default(0),
  limit: integer('limit').notNull().default(20),
}, (table) => [
  primaryKey({ columns: [table.userId, table.date] }),
]);

export const championPredictions = sqliteTable('champion_predictions', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id),
  date: text('date').notNull(),
  championTeamId: text('champion_team_id').notNull().references(() => teams.id),
  strategy: text('strategy').notNull().default('balanced'),
  predictionJson: text('prediction_json').notNull(),
  updatedAt: text('updated_at').notNull(),
}, (table) => [
  uniqueIndex('idx_champion_predictions_user_date').on(table.userId, table.date),
]);

export const matchResultUpdates = sqliteTable('match_result_updates', {
  matchId: text('match_id').primaryKey().references(() => matches.id),
  homeScore: integer('home_score'),
  awayScore: integer('away_score'),
  winnerTeamId: text('winner_team_id'),
  status: text('status').notNull().default('未进行'),
  updatedAt: text('updated_at').notNull(),
});

export const playerCache = sqliteTable('player_cache', {
  id: text('id').primaryKey(),
  year: integer('year').notNull(),
  source: text('source').notNull(),
  dataJson: text('data_json').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const fifaRankingCache = sqliteTable('fifa_ranking_cache', {
  id: text('id').primaryKey(),
  rank: integer('rank').notNull(),
  teamNameEn: text('team_name_en').notNull(),
  confederation: text('confederation'),
  totalPoints: real('total_points'),
  decimalTotalPoints: real('decimal_total_points'),
  rankingMovement: integer('ranking_movement').default(0),
  prevRank: integer('prev_rank'),
  matches: integer('matches'),
  pubDate: text('pub_date'),
  updatedAt: text('updated_at').notNull(),
});

export const playerChineseNameCache = sqliteTable('player_chinese_name_cache', {
  nameEn: text('name_en').primaryKey(),
  nameCn: text('name_cn').notNull(),
  source: text('source').notNull().default('wikipedia'),
  updatedAt: text('updated_at').notNull(),
});
