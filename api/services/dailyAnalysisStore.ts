import { mkdir, readFile, writeFile } from 'fs/promises';
import path from 'path';
import type { ScorePredictionAnalysis } from '../../shared/types.js';

const dataDir = path.resolve(process.cwd(), 'data');
const filePath = path.join(dataDir, 'daily-prediction-analyses.json');
const usageFilePath = path.join(dataDir, 'daily-prediction-analysis-usage.json');
export const DAILY_ANALYSIS_LIMIT = 20;

type UserAnalysisStore = Record<string, Record<string, ScorePredictionAnalysis>>;
type UserUsageStore = Record<string, Record<string, number>>;

function beijingDate() {
  const value = new Date(Date.now() + 8 * 60 * 60 * 1000);
  return value.toISOString().slice(0, 10);
}

async function readStore(): Promise<UserAnalysisStore> {
  try {
    const content = await readFile(filePath, 'utf-8');
    return JSON.parse(content) as UserAnalysisStore;
  } catch {
    return {};
  }
}

async function writeStore(items: UserAnalysisStore) {
  await mkdir(dataDir, { recursive: true });
  await writeFile(filePath, `${JSON.stringify(items, null, 2)}\n`, 'utf-8');
}

async function readUsageStore(): Promise<UserUsageStore> {
  try {
    const content = await readFile(usageFilePath, 'utf-8');
    return JSON.parse(content) as UserUsageStore;
  } catch {
    return {};
  }
}

async function writeUsageStore(items: UserUsageStore) {
  await mkdir(dataDir, { recursive: true });
  await writeFile(usageFilePath, `${JSON.stringify(items, null, 2)}\n`, 'utf-8');
}

export async function listDailyPredictionAnalyses(userId: string) {
  const store = await readStore();
  return Object.values(store[userId] ?? {}).sort((a, b) => a.matchId.localeCompare(b.matchId));
}

export async function saveDailyPredictionAnalysis(userId: string, input: ScorePredictionAnalysis) {
  const store = await readStore();
  const analysis = {
    ...input,
    updatedAt: new Date().toISOString(),
  };
  store[userId] = { ...(store[userId] ?? {}), [input.matchId]: analysis };
  await writeStore(store);
  return analysis;
}

export async function getDailyAnalysisUsage(userId: string) {
  const store = await readUsageStore();
  const date = beijingDate();
  return {
    date,
    used: store[userId]?.[date] ?? 0,
    limit: DAILY_ANALYSIS_LIMIT,
    remaining: Math.max(0, DAILY_ANALYSIS_LIMIT - (store[userId]?.[date] ?? 0)),
  };
}

export async function consumeDailyAnalysisUsage(userId: string) {
  const store = await readUsageStore();
  const date = beijingDate();
  const used = store[userId]?.[date] ?? 0;
  const nextUsed = used + 1;
  store[userId] = { ...(store[userId] ?? {}), [date]: nextUsed };
  await writeUsageStore(store);
  return {
    date,
    used: nextUsed,
    limit: DAILY_ANALYSIS_LIMIT,
    remaining: Math.max(0, DAILY_ANALYSIS_LIMIT - nextUsed),
  };
}
