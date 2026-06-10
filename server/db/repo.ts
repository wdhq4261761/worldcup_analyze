import { eq, and, desc, sql } from 'drizzle-orm';
import { getDb, isPostgres } from './index.js';
import * as sqliteSchema from './schema-sqlite.js';
import * as pgSchema from './schema-pg.js';
import type {
  DailyPrediction,
  ScorePredictionAnalysis,
  ChampionPredictionRecord,
  MatchResultUpdate,
  YearSummary,
  Team,
  Player,
  Match,
  GoalkeeperStat,
  DataStatusItem,
} from '../../shared/types.js';

export interface FifaRankingCacheItem {
  id: string;
  rank: number;
  teamNameEn: string;
  confederation: string | null;
  totalPoints: number | null;
  decimalTotalPoints: number | null;
  rankingMovement: number | null;
  prevRank: number | null;
  matches: number | null;
  pubDate: string | null;
  updatedAt: string;
}

// ── Helpers ──────────────────────────────────────────────────────────

type StoredUser = {
  id: string;
  username: string;
  role: 'admin' | 'user';
  passwordHash: string;
  salt: string;
  createdAt: string;
};

// 使用 any 绕过 SQLite/PG schema 联合类型不兼容的问题
// 两种 schema 的表名和字段名完全一致，查询 API 也相同
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function tables() {
  return (isPostgres() ? pgSchema : sqliteSchema) as any;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function dbAny() {
  return getDb() as any;
}

// ── 用户相关 ─────────────────────────────────────────────────────────

export async function findUserById(id: string): Promise<StoredUser | undefined> {
  const db = dbAny();
  const t = tables();
  const rows = await db.select().from(t.users).where(eq(t.users.id, id)).limit(1);
  return rows[0] as StoredUser | undefined;
}

export async function findUserByUsername(username: string): Promise<StoredUser | undefined> {
  const db = dbAny();
  const t = tables();
  const rows = await db.select().from(t.users).where(eq(t.users.username, username)).limit(1);
  return rows[0] as StoredUser | undefined;
}

export async function createUser(user: StoredUser): Promise<void> {
  const db = dbAny();
  const t = tables();
  await db.insert(t.users).values({
    id: user.id,
    username: user.username,
    role: user.role,
    passwordHash: user.passwordHash,
    salt: user.salt,
    createdAt: user.createdAt,
  });
}

export async function listAllUsers(): Promise<Array<{ id: string; username: string; role: string; createdAt: string }>> {
  const db = dbAny();
  const t = tables();
  const rows = await db.select({
    id: t.users.id,
    username: t.users.username,
    role: t.users.role,
    createdAt: t.users.createdAt,
  }).from(t.users).orderBy(t.users.username);
  return rows;
}

// ── 每日预测相关 ─────────────────────────────────────────────────────

export async function listDailyPredictions(userId: string): Promise<DailyPrediction[]> {
  const db = dbAny();
  const t = tables();
  const rows = await db.select().from(t.dailyPredictions).where(eq(t.dailyPredictions.userId, userId)).orderBy(t.dailyPredictions.matchId);
  return rows.map((row: any) => ({
    matchId: row.matchId,
    predictedHomeScore: row.predictedHomeScore ?? undefined,
    predictedAwayScore: row.predictedAwayScore ?? undefined,
    updatedAt: row.updatedAt,
    actualHomeScore: row.actualHomeScore ?? undefined,
    actualAwayScore: row.actualAwayScore ?? undefined,
    resultStatus: row.resultStatus ?? '未结算',
  }));
}

export async function saveDailyPrediction(userId: string, prediction: DailyPrediction): Promise<void> {
  const db = dbAny();
  const t = tables();
  const updatedAt = new Date().toISOString();
  await db
    .insert(t.dailyPredictions)
    .values({
      userId,
      matchId: prediction.matchId,
      predictedHomeScore: prediction.predictedHomeScore ?? null,
      predictedAwayScore: prediction.predictedAwayScore ?? null,
      updatedAt,
      actualHomeScore: prediction.actualHomeScore ?? null,
      actualAwayScore: prediction.actualAwayScore ?? null,
      resultStatus: prediction.resultStatus ?? '未结算',
    })
    .onConflictDoUpdate({
      target: [t.dailyPredictions.userId, t.dailyPredictions.matchId],
      set: {
        predictedHomeScore: prediction.predictedHomeScore ?? null,
        predictedAwayScore: prediction.predictedAwayScore ?? null,
        updatedAt,
        actualHomeScore: prediction.actualHomeScore ?? null,
        actualAwayScore: prediction.actualAwayScore ?? null,
        resultStatus: prediction.resultStatus ?? '未结算',
      },
    });
}

export async function countUserPredictions(userId: string): Promise<number> {
  const db = dbAny();
  const t = tables();
  const rows = await db.select({ count: sql<number>`count(*)` }).from(t.dailyPredictions).where(eq(t.dailyPredictions.userId, userId));
  return rows[0]?.count ?? 0;
}

export async function listAllUserPredictionCounts(): Promise<Record<string, number>> {
  const db = dbAny();
  const t = tables();
  const rows = await db.select({
    userId: t.dailyPredictions.userId,
    count: sql<number>`count(*)`,
  }).from(t.dailyPredictions).groupBy(t.dailyPredictions.userId);
  const result: Record<string, number> = {};
  for (const row of rows) {
    result[row.userId] = row.count;
  }
  return result;
}

// ── 智能分析相关 ─────────────────────────────────────────────────────

export async function listDailyAnalyses(userId: string): Promise<ScorePredictionAnalysis[]> {
  const db = dbAny();
  const t = tables();
  const rows = await db.select().from(t.dailyPredictionAnalyses).where(eq(t.dailyPredictionAnalyses.userId, userId)).orderBy(t.dailyPredictionAnalyses.matchId);
  return rows.map((row: any) => JSON.parse(row.analysisJson) as ScorePredictionAnalysis);
}

export async function saveDailyAnalysis(userId: string, matchId: string, analysis: ScorePredictionAnalysis): Promise<void> {
  const db = dbAny();
  const t = tables();
  const id = `${userId}-${matchId}`;
  const analysisJson = JSON.stringify(analysis);
  await db
    .insert(t.dailyPredictionAnalyses)
    .values({
      id,
      userId,
      matchId,
      analysisJson,
      createdAt: new Date().toISOString(),
    })
    .onConflictDoUpdate({
      target: [t.dailyPredictionAnalyses.id],
      set: {
        analysisJson,
      },
    });
}

export async function getAnalysisUsage(userId: string, date: string): Promise<{ used: number; limit: number }> {
  const db = dbAny();
  const t = tables();
  const rows = await db.select().from(t.dailyAnalysisUsage).where(and(eq(t.dailyAnalysisUsage.userId, userId), eq(t.dailyAnalysisUsage.date, date))).limit(1);
  if (rows.length === 0) return { used: 0, limit: 20 };
  return { used: rows[0].used, limit: rows[0].limit };
}

export async function incrementAnalysisUsage(userId: string, date: string): Promise<{ used: number; limit: number }> {
  const db = dbAny();
  const t = tables();
  const current = await getAnalysisUsage(userId, date);
  const newUsed = current.used + 1;

  await db
    .insert(t.dailyAnalysisUsage)
    .values({
      userId,
      date,
      used: newUsed,
      limit: current.limit,
    })
    .onConflictDoUpdate({
      target: [t.dailyAnalysisUsage.userId, t.dailyAnalysisUsage.date],
      set: {
        used: newUsed,
      },
    });

  return { used: newUsed, limit: current.limit };
}

// ── 冠军预测相关 ─────────────────────────────────────────────────────

export async function getTodayChampionPrediction(userId: string, date: string): Promise<ChampionPredictionRecord | null> {
  const db = dbAny();
  const t = tables();
  const rows = await db.select().from(t.championPredictions).where(and(eq(t.championPredictions.userId, userId), eq(t.championPredictions.date, date))).limit(1);
  if (rows.length === 0) return null;
  const row = rows[0];
  return {
    date: row.date,
    championTeamId: row.championTeamId,
    strategy: row.strategy,
    prediction: JSON.parse(row.predictionJson),
    updatedAt: row.updatedAt,
  };
}

export async function listChampionPredictions(userId: string): Promise<ChampionPredictionRecord[]> {
  const db = dbAny();
  const t = tables();
  const rows = await db.select().from(t.championPredictions).where(eq(t.championPredictions.userId, userId)).orderBy(desc(t.championPredictions.updatedAt));
  return rows.map((row: any) => ({
    date: row.date,
    championTeamId: row.championTeamId,
    strategy: row.strategy,
    prediction: JSON.parse(row.predictionJson),
    updatedAt: row.updatedAt,
  }));
}

export async function saveChampionPrediction(record: ChampionPredictionRecord & { userId: string }): Promise<void> {
  const db = dbAny();
  const t = tables();
  const id = `${record.userId}-${record.date}`;
  const predictionJson = JSON.stringify(record.prediction);
  const updatedAt = new Date().toISOString();

  await db
    .insert(t.championPredictions)
    .values({
      id,
      userId: record.userId,
      date: record.date,
      championTeamId: record.championTeamId,
      strategy: record.strategy,
      predictionJson,
      updatedAt,
    })
    .onConflictDoUpdate({
      target: [t.championPredictions.id],
      set: {
        championTeamId: record.championTeamId,
        strategy: record.strategy,
        predictionJson,
        updatedAt,
      },
    });
}

// ── 赛果相关 ─────────────────────────────────────────────────────────

export async function listMatchResultUpdates(): Promise<MatchResultUpdate[]> {
  const db = dbAny();
  const t = tables();
  const rows = await db.select().from(t.matchResultUpdates).orderBy(t.matchResultUpdates.matchId);
  return rows.map((row: any) => ({
    matchId: row.matchId,
    homeScore: row.homeScore ?? undefined,
    awayScore: row.awayScore ?? undefined,
    winnerTeamId: row.winnerTeamId ?? undefined,
    status: row.status as MatchResultUpdate['status'],
    updatedAt: row.updatedAt,
  }));
}

export async function saveMatchResultUpdate(update: MatchResultUpdate): Promise<void> {
  const db = dbAny();
  const t = tables();
  await db
    .insert(t.matchResultUpdates)
    .values({
      matchId: update.matchId,
      homeScore: update.homeScore ?? null,
      awayScore: update.awayScore ?? null,
      winnerTeamId: update.winnerTeamId ?? null,
      status: update.status,
      updatedAt: update.updatedAt,
    })
    .onConflictDoUpdate({
      target: [t.matchResultUpdates.matchId],
      set: {
        homeScore: update.homeScore ?? null,
        awayScore: update.awayScore ?? null,
        winnerTeamId: update.winnerTeamId ?? null,
        status: update.status,
        updatedAt: update.updatedAt,
      },
    });
}

export async function saveMatchResultUpdates(updates: MatchResultUpdate[]): Promise<void> {
  for (const update of updates) {
    await saveMatchResultUpdate(update);
  }
}

// ── 核心数据查询 ─────────────────────────────────────────────────────

export async function findYearSummary(year: number): Promise<YearSummary | undefined> {
  const db = dbAny();
  const t = tables();
  const rows = await db.select().from(t.worldCupYears).where(eq(t.worldCupYears.year, year)).limit(1);
  if (rows.length === 0) return undefined;
  const row = rows[0];
  return {
    year: row.year,
    host: row.host,
    championTeamId: row.championTeamId ?? undefined,
    totalGoals: 0,
    totalMatches: 0,
    dataStatus: row.dataStatus as YearSummary['dataStatus'],
    updatedAt: row.updatedAt,
  };
}

export async function findTeam(teamId: string): Promise<Team | undefined> {
  const db = dbAny();
  const t = tables();
  const rows = await db.select().from(t.teams).where(eq(t.teams.id, teamId)).limit(1);
  if (rows.length === 0) return undefined;
  const row = rows[0];
  return {
    id: row.id,
    year: row.year as Team['year'],
    nameCn: row.nameCn,
    nameEn: row.nameEn,
    confederation: row.confederation ?? '',
    groupName: row.groupName ?? undefined,
    fifaRank: row.fifaRank ?? undefined,
    worldCupAppearances: row.worldCupAppearances ?? undefined,
    isChampion: row.isChampion === 1,
    strength: row.strength,
    style: row.style ?? '',
    dataStatus: row.dataStatus as Team['dataStatus'],
  };
}

export async function findTeamsByYear(year: number): Promise<Team[]> {
  const db = dbAny();
  const t = tables();
  const rows = await db.select().from(t.teams).where(eq(t.teams.year, year));
  return rows.map((row: any) => ({
    id: row.id,
    year: row.year as Team['year'],
    nameCn: row.nameCn,
    nameEn: row.nameEn,
    confederation: row.confederation ?? '',
    groupName: row.groupName ?? undefined,
    fifaRank: row.fifaRank ?? undefined,
    worldCupAppearances: row.worldCupAppearances ?? undefined,
    isChampion: row.isChampion === 1,
    strength: row.strength,
    style: row.style ?? '',
    dataStatus: row.dataStatus as Team['dataStatus'],
  }));
}

export async function findPlayersByTeam(teamId: string): Promise<Player[]> {
  const db = dbAny();
  const t = tables();
  const rows = await db.select().from(t.players).where(eq(t.players.teamId, teamId));
  return rows.map((row: any) => ({
    id: row.id,
    teamId: row.teamId,
    name: row.name,
    nameCn: row.nameCn ?? undefined,
    position: row.position as Player['position'],
    goals: row.goals,
    assists: row.assists,
    appearances: row.appearances ?? 0,
    radar: {
      attack: row.attack,
      creativity: row.creativity,
      defense: row.defense,
      speed: row.speed,
      stamina: row.stamina,
      consistency: row.consistency,
    },
    note: row.note ?? undefined,
  }));
}

export async function findPlayersByYear(year: number): Promise<Player[]> {
  const db = dbAny();
  const t = tables();
  const teamRows = await db.select({ id: t.teams.id }).from(t.teams).where(eq(t.teams.year, year));
  const teamIds = teamRows.map((r: any) => r.id);
  if (teamIds.length === 0) return [];
  const rows = await db.select().from(t.players).where(sql`${t.players.teamId} IN (${sql.join(teamIds.map((id: string) => sql`${id}`), sql`, `)})`);
  return rows.map((row: any) => ({
    id: row.id,
    teamId: row.teamId,
    name: row.name,
    nameCn: row.nameCn ?? undefined,
    position: row.position as Player['position'],
    goals: row.goals,
    assists: row.assists,
    appearances: row.appearances ?? 0,
    radar: {
      attack: row.attack,
      creativity: row.creativity,
      defense: row.defense,
      speed: row.speed,
      stamina: row.stamina,
      consistency: row.consistency,
    },
    note: row.note ?? undefined,
  }));
}

export async function findMatchesByYear(year: number): Promise<Match[]> {
  const db = dbAny();
  const t = tables();
  const rows = await db.select().from(t.matches).where(eq(t.matches.year, year)).orderBy(t.matches.kickoffBeijing);
  return rows.map((row: any) => ({
    id: row.id,
    year: row.year as Match['year'],
    stage: row.stage,
    kickoffBeijing: row.kickoffBeijing,
    homeTeamId: row.homeTeamId,
    awayTeamId: row.awayTeamId,
    homeSlot: row.homeSlot ?? undefined,
    awaySlot: row.awaySlot ?? undefined,
    homeScore: row.homeScore ?? undefined,
    awayScore: row.awayScore ?? undefined,
    winnerTeamId: row.winnerTeamId ?? undefined,
    winnerSlot: row.winnerSlot ?? undefined,
    venue: row.venue ?? undefined,
    dataStatus: row.dataStatus as Match['dataStatus'],
  }));
}

export async function findGoalkeepersByYear(year: number): Promise<GoalkeeperStat[]> {
  const db = dbAny();
  const t = tables();
  const teamRows = await db.select({ id: t.teams.id }).from(t.teams).where(eq(t.teams.year, year));
  const teamIds = teamRows.map((r: any) => r.id);
  if (teamIds.length === 0) return [];
  const rows = await db.select().from(t.goalkeeperStats).where(sql`${t.goalkeeperStats.teamId} IN (${sql.join(teamIds.map((id: string) => sql`${id}`), sql`, `)})`);
  return rows.map((row: any) => ({
    id: row.id,
    teamId: row.teamId,
    playerName: row.playerName,
    saves: row.saves,
    goalsConceded: row.goalsConceded,
    cleanSheets: row.cleanSheets,
    saveRate: row.saveRate ?? 0,
  }));
}

export async function findDataStatus(): Promise<DataStatusItem[]> {
  // DataStatusItem is computed dynamically from data, not stored in DB
  // Return empty array; callers should use worldcupData.ts directly
  return [];
}

// ── 球员缓存 ─────────────────────────────────────────────────────────

export async function getPlayerCache(year: number, source: string): Promise<any | null> {
  const db = dbAny();
  const t = tables();
  const rows = await db.select().from(t.playerCache).where(and(eq(t.playerCache.year, year), eq(t.playerCache.source, source))).limit(1);
  if (rows.length === 0) return null;
  return JSON.parse(rows[0].dataJson);
}

export async function savePlayerCache(id: string, year: number, source: string, data: any): Promise<void> {
  const db = dbAny();
  const t = tables();
  const dataJson = JSON.stringify(data);
  const updatedAt = new Date().toISOString();
  await db
    .insert(t.playerCache)
    .values({ id, year, source, dataJson, updatedAt })
    .onConflictDoUpdate({
      target: [t.playerCache.id],
      set: { dataJson, updatedAt },
    });
}

// ── FIFA 排名缓存 ────────────────────────────────────────────────────

export async function listFifaRankings(): Promise<FifaRankingCacheItem[]> {
  const db = dbAny();
  const t = tables();
  const rows = await db.select().from(t.fifaRankingCache).orderBy(t.fifaRankingCache.rank);
  return rows.map((row: any) => ({
    id: row.id,
    rank: row.rank,
    teamNameEn: row.teamNameEn,
    confederation: row.confederation ?? null,
    totalPoints: row.totalPoints ?? null,
    decimalTotalPoints: row.decimalTotalPoints ?? null,
    rankingMovement: row.rankingMovement ?? null,
    prevRank: row.prevRank ?? null,
    matches: row.matches ?? null,
    pubDate: row.pubDate ?? null,
    updatedAt: row.updatedAt,
  }));
}

export async function saveFifaRankings(items: FifaRankingCacheItem[]): Promise<void> {
  const db = dbAny();
  const t = tables();
  for (const item of items) {
    await db
      .insert(t.fifaRankingCache)
      .values({
        id: item.id,
        rank: item.rank,
        teamNameEn: item.teamNameEn,
        confederation: item.confederation ?? null,
        totalPoints: item.totalPoints ?? null,
        decimalTotalPoints: item.decimalTotalPoints ?? null,
        rankingMovement: item.rankingMovement ?? 0,
        prevRank: item.prevRank ?? null,
        matches: item.matches ?? null,
        pubDate: item.pubDate ?? null,
        updatedAt: item.updatedAt,
      })
      .onConflictDoUpdate({
        target: [t.fifaRankingCache.id],
        set: {
          rank: item.rank,
          teamNameEn: item.teamNameEn,
          confederation: item.confederation ?? null,
          totalPoints: item.totalPoints ?? null,
          decimalTotalPoints: item.decimalTotalPoints ?? null,
          rankingMovement: item.rankingMovement ?? 0,
          prevRank: item.prevRank ?? null,
          matches: item.matches ?? null,
          pubDate: item.pubDate ?? null,
          updatedAt: item.updatedAt,
        },
      });
  }
}

// ── 球员中文名缓存 ──────────────────────────────────────────────────

export async function getEnrichedChineseNameFromDb(nameEn: string): Promise<string | null> {
  const db = dbAny();
  const t = tables();
  const rows = await db.select().from(t.playerChineseNameCache).where(eq(t.playerChineseNameCache.nameEn, nameEn)).limit(1);
  if (rows.length === 0) return null;
  return rows[0].nameCn as string;
}

export async function getAllEnrichedChineseNames(): Promise<Record<string, string>> {
  const db = dbAny();
  const t = tables();
  const rows = await db.select().from(t.playerChineseNameCache);
  const result: Record<string, string> = {};
  for (const row of rows) {
    result[row.nameEn as string] = row.nameCn as string;
  }
  return result;
}

export async function saveEnrichedChineseName(nameEn: string, nameCn: string, source = 'wikipedia'): Promise<void> {
  const db = dbAny();
  const t = tables();
  const updatedAt = new Date().toISOString();
  await db
    .insert(t.playerChineseNameCache)
    .values({ nameEn, nameCn, source, updatedAt })
    .onConflictDoUpdate({
      target: [t.playerChineseNameCache.nameEn],
      set: { nameCn, source, updatedAt },
    });
}

export async function saveEnrichedChineseNames(items: Array<{ nameEn: string; nameCn: string; source?: string }>): Promise<void> {
  for (const item of items) {
    await saveEnrichedChineseName(item.nameEn, item.nameCn, item.source ?? 'wikipedia');
  }
}
