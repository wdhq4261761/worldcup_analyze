import { mkdir, readFile, writeFile } from 'fs/promises';
import path from 'path';
import type { ChampionPredictionRecord, PredictionResponse } from '../../shared/types.js';

const dataDir = path.resolve(process.cwd(), 'data');
const filePath = path.join(dataDir, 'champion-predictions.json');

type UserChampionStore = Record<string, Record<string, ChampionPredictionRecord>>;

function beijingDate() {
  const value = new Date(Date.now() + 8 * 60 * 60 * 1000);
  return value.toISOString().slice(0, 10);
}

async function readStore(): Promise<UserChampionStore> {
  try {
    const content = await readFile(filePath, 'utf-8');
    return JSON.parse(content) as UserChampionStore;
  } catch {
    return {};
  }
}

async function writeStore(items: UserChampionStore) {
  await mkdir(dataDir, { recursive: true });
  await writeFile(filePath, `${JSON.stringify(items, null, 2)}\n`, 'utf-8');
}

export async function getTodayChampionPrediction(userId: string) {
  const store = await readStore();
  return store[userId]?.[beijingDate()] ?? null;
}

export async function listChampionPredictions(userId: string) {
  const store = await readStore();
  return Object.values(store[userId] ?? {}).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function saveTodayChampionPrediction(userId: string, championTeamId: string, strategy: string, prediction: PredictionResponse) {
  const store = await readStore();
  const date = beijingDate();
  const existing = store[userId]?.[date];
  if (existing) return existing;

  const record: ChampionPredictionRecord = {
    date,
    championTeamId,
    strategy,
    prediction,
    updatedAt: new Date().toISOString(),
  };
  store[userId] = { ...(store[userId] ?? {}), [date]: record };
  await writeStore(store);
  return record;
}
