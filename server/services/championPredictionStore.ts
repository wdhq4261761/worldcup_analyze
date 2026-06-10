import type { ChampionPredictionRecord, PredictionResponse } from '../../shared/types.js';
import * as repo from '../db/repo.js';

function beijingDate() {
  const value = new Date(Date.now() + 8 * 60 * 60 * 1000);
  return value.toISOString().slice(0, 10);
}

export async function getTodayChampionPrediction(userId: string) {
  return repo.getTodayChampionPrediction(userId, beijingDate());
}

export async function listChampionPredictions(userId: string) {
  return repo.listChampionPredictions(userId);
}

export async function saveTodayChampionPrediction(userId: string, championTeamId: string, strategy: string, prediction: PredictionResponse) {
  const date = beijingDate();
  const existing = await repo.getTodayChampionPrediction(userId, date);
  if (existing) return existing;

  const record: ChampionPredictionRecord & { userId: string } = {
    userId,
    date,
    championTeamId,
    strategy,
    prediction,
    updatedAt: new Date().toISOString(),
  };
  await repo.saveChampionPrediction(record);
  return record;
}
