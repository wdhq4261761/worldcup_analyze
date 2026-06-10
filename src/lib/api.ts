import type { AdminPredictionUser, AdminUserPredictionRow, ChampionPredictionRecord, DailyPrediction, DataStatusItem, DataSourceStatus, FifaRankingResponse, GoalkeeperStat, Match, Player, PlayerXgStats, ScorePredictionAnalysis, Team, TeamHistoricalStats, TeamXgStats, WorldCup2026Standings, YearSummary } from '../../shared/types';

export type AuthUser = {
  id: string;
  username: string;
  role: 'admin' | 'user';
};

const tokenKey = 'worldcup-auth-token';

export const authToken = {
  get: () => localStorage.getItem(tokenKey),
  set: (token: string) => localStorage.setItem(tokenKey, token),
  clear: () => localStorage.removeItem(tokenKey),
};

export type BaiduSourceStatus = {
  sourceUrl: string;
  reachable: boolean;
  mode: 'fifa-official-cache';
  message: string;
  checkedAt: string;
};

export type WorldCup2026SourceStatus = {
  sourceUrl: string;
  reachable: boolean;
  mode: 'live' | 'fallback';
  message: string;
  checkedAt: string;
};

const json = async <T>(url: string, options?: RequestInit): Promise<T> => {
  const token = authToken.get();
  const response = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options?.headers ?? {}),
    },
    ...options,
  });
  if (!response.ok) {
    throw new Error(await response.text());
  }
  return response.json();
};

export const api = {
  me: () => json<{ user: AuthUser }>('/api/auth/me'),
  register: (input: { username: string; password: string; confirmPassword: string }) => json<{ user: AuthUser; token: string }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
  }),
  login: (input: { username: string; password: string }) => json<{ user: AuthUser; token: string }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(input),
  }),
  logout: () => json<{ success: boolean }>('/api/auth/logout', { method: 'POST' }),
  summary: () => json<{ summaries: YearSummary[]; dataStatus: DataStatusItem[] }>('/api/summary'),
  teams: (year?: number) => json<Team[]>(`/api/teams${year ? `?year=${year}` : ''}`),
  team: (teamId: string) => json<{ team: Team; players: Player[]; matches: Match[] }>(`/api/teams/${teamId}`),
  matches: (year?: number) => json<Match[]>(`/api/matches${year ? `?year=${year}` : ''}`),
  worldCup2026Standings: () => json<WorldCup2026Standings>('/api/worldcup-2026/standings'),
  goalkeepers: (year?: number) => json<GoalkeeperStat[]>(`/api/goalkeepers${year ? `?year=${year}` : ''}`),
  topScorers: (year?: number) => json<Player[]>(`/api/stats/top-scorers${year ? `?year=${year}` : ''}`),
  topAssists: (year?: number) => json<Player[]>(`/api/stats/top-assists${year ? `?year=${year}` : ''}`),
  dataStatus: () => json<DataStatusItem[]>('/api/admin/data-status'),
  adminUsers: () => json<AdminPredictionUser[]>('/api/admin/users'),
  adminUserPredictions: (userId: string) => json<AdminUserPredictionRow[]>(`/api/admin/users/${userId}/predictions`),
  adminRecompute: () => json<{ success: boolean; message: string }>('/api/admin/recompute', { method: 'POST' }),
  baidu2022Source: () => json<BaiduSourceStatus>('/api/sources/baidu-2022'),
  worldCup2026Source: () => json<WorldCup2026SourceStatus>('/api/sources/worldcup-2026'),
  dailyPredictions: () => json<DailyPrediction[]>('/api/daily-predictions'),
  dailyPredictionAnalyses: () => json<ScorePredictionAnalysis[]>('/api/daily-predictions/analyses'),
  saveDailyPrediction: (matchId: string, input: Partial<DailyPrediction>) => json<DailyPrediction>(`/api/daily-predictions/${matchId}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  }),
  analyzeDailyPrediction: (matchId: string) => json<ScorePredictionAnalysis>(`/api/daily-predictions/${matchId}/analyze`, {
    method: 'POST',
  }),
  todayChampionPrediction: () => json<ChampionPredictionRecord | null>('/api/predictions/champion-path/today'),
  championPredictionHistory: () => json<ChampionPredictionRecord[]>('/api/predictions/champion-path/history'),
  predict: (championTeamId: string, strategy = 'balanced') => json<ChampionPredictionRecord>('/api/predictions/champion-path', {
    method: 'POST',
    body: JSON.stringify({ championTeamId, strategy }),
  }),
  rankings: () => json<FifaRankingResponse>('/api/rankings'),
  adminRefreshRankings: () => json<void>('/api/admin/rankings/refresh', { method: 'POST' }),
  xgStats: (year?: number) => json<{ players: PlayerXgStats[]; teams: TeamXgStats[] }>(`/api/stats/xg${year ? `?year=${year}` : ''}`),
  adminImportGoalkeepers: () => json<{ imported: number }>('/api/admin/import/goalkeepers', { method: 'POST' }),
  adminImportXg: () => json<{ imported: number }>('/api/admin/import/xg', { method: 'POST' }),
  historicalWinRate: (teamNameEn: string) => json<TeamHistoricalStats>(`/api/historical/win-rate?team=${encodeURIComponent(teamNameEn)}`),
  historicalAppearances: (teamNameEn: string) => json<TeamHistoricalStats>(`/api/historical/appearances?team=${encodeURIComponent(teamNameEn)}`),
  dataSourceStatus: () => json<DataSourceStatus[]>('/api/sources/status'),
  teamLogo: (teamId: string) => json<{ logoUrl: string | null; flagUrl: string | null }>(`/api/teams/${teamId}/logo`),
  teamLogos: (year = 2026) => json<Record<string, { logoUrl: string | null; flagUrl: string | null }>>(`/api/teams/logos?year=${year}`),
  adminSyncLogos: () => json<{ synced: number }>('/api/admin/sync-logos', { method: 'POST' }),
  adminRefreshRadar: () => json<{ fetched: number; cached: number; failed: number }>('/api/admin/refresh-radar', { method: 'POST' }),
  radarStatus: () => json<{ source: string; cached: number; lastUpdated: string | null }>('/api/radar/status'),
  adminEnrichChineseNames: () => json<{ found: number; notFound: string[]; total: number; alreadyHad: number; errors: string[] }>('/api/admin/enrich-chinese-names', { method: 'POST' }),
  chineseNamesStatus: () => json<{ cached: number; total: number; missing: number }>('/api/chinese-names/status'),
};
