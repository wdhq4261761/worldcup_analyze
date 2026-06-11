export type WorldCupYear = 2018 | 2022 | 2026;
export type PlayerPosition = 'GK' | 'DF' | 'MF' | 'FW';

export interface RadarValues {
  attack: number;
  creativity: number;
  defense: number;
  speed: number;
  stamina: number;
  consistency: number;
}

export interface Team {
  id: string;
  year: WorldCupYear;
  nameCn: string;
  nameEn: string;
  confederation: string;
  groupName?: string;
  fifaRank?: number;
  rankingMovement?: number;
  worldCupAppearances?: number;
  isChampion?: boolean;
  strength: number;
  style: string;
  dataStatus: '完整' | '部分' | '待补充';
  logoUrl?: string;
  flagUrl?: string;
}

export interface Player {
  id: string;
  teamId: string;
  name: string;
  nameCn?: string;
  position: PlayerPosition;
  goals: number;
  assists: number;
  appearances: number;
  radar?: RadarValues;
  note?: string;
  marketValue?: string;
}

export interface Match {
  id: string;
  year: WorldCupYear;
  stage: string;
  kickoffBeijing: string;
  homeTeamId: string;
  awayTeamId: string;
  homeSlot?: string;
  awaySlot?: string;
  homeScore?: number;
  awayScore?: number;
  winnerTeamId?: string;
  winnerSlot?: string;
  venue?: string;
  dataStatus: '完整' | '部分' | '待补充';
}

export interface MatchResultUpdate {
  matchId: string;
  homeScore?: number;
  awayScore?: number;
  winnerTeamId?: string;
  status: '未进行' | '已完赛';
  updatedAt: string;
}

export interface GroupStandingRow {
  teamId: string;
  groupName: string;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  points: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
}

export interface WorldCup2026Standings {
  sourceUrl: string;
  updatedAt: string;
  groups: Record<string, GroupStandingRow[]>;
  knockout: Match[];
}

export interface GoalkeeperStat {
  id: string;
  teamId: string;
  playerName: string;
  saves: number;
  goalsConceded: number;
  cleanSheets: number;
  saveRate: number;
  psxg?: number;
  dataSource?: string;
}

export interface PlayerXgStats {
  playerId: string;
  playerName: string;
  teamId: string;
  teamName: string;
  totalXg: number;
  shots: number;
  goals: number;
  xgPerShot: number;
}

export interface TeamXgStats {
  teamId: string;
  teamName: string;
  avgXg: number;
  avgXga: number;
  totalXg: number;
  totalXga: number;
  matches: number;
}

export interface TeamHistoricalStats {
  teamNameEn: string;
  appearances: number;
  winRate: number;
  goalsForAvg: number;
  goalsAgainstAvg: number;
  avgGoalsFor?: number;
  avgGoalsAgainst?: number;
  bestResult?: string;
  details: Array<{
    year: number;
    gamesPlayed: number;
    wins: number;
    draws: number;
    losses: number;
    goalsFor: number;
    goalsAgainst: number;
  }>;
}

export interface DataSourceStatus {
  name: string;
  available: boolean;
  lastUpdated: string | null;
  recordCount: number;
  source: string;
  status?: 'connected' | 'disconnected' | 'error' | 'not_configured';
  records?: number;
  lastSync?: string | null;
  apiKeyConfigured?: boolean;
  note?: string;
}

export interface YearSummary {
  year: number;
  host: string;
  championTeamId?: string;
  championName?: string;
  runnerUpName?: string;
  finalScore?: string;
  totalGoals: number;
  totalMatches: number;
  dataStatus: '完整' | '部分' | '待补充';
  updatedAt: string;
  sourceNote?: string;
}

export interface DataStatusItem {
  name: string;
  records: number;
  status: '完整' | '部分' | '待补充';
  updatedAt: string;
  note: string;
}

export interface DailyPrediction {
  matchId: string;
  predictedHomeScore?: number;
  predictedAwayScore?: number;
  updatedAt: string;
  actualHomeScore?: number;
  actualAwayScore?: number;
  resultStatus?: '未结算' | '正确' | '错误';
}

export interface AdminPredictionUser {
  id: string;
  username: string;
  role: 'admin' | 'user';
  createdAt: string;
  predictionCount: number;
}

export interface AdminUserPredictionRow extends DailyPrediction {
  match: Match;
}

export interface ScoreAlternative {
  homeScore: number;
  awayScore: number;
  label: string;
  reason: string;
}

export interface ScorePredictionAnalysis {
  matchId: string;
  predictedHomeScore: number;
  predictedAwayScore: number;
  confidence: number;
  source: '大模型' | '本地模型';
  updatedAt?: string;
  score: 1 | 2 | 3;
  verdict: string;
  shape: string;
  reasons: string[];
  risks: string[];
  alternatives: ScoreAlternative[];
  recommendation: string;
  context: {
    strength: string;
    history: string;
    players: string;
    publicInfo?: string;
  };
}

export interface PredictionRequest {
  championTeamId: string;
  strategy?: 'balanced' | 'optimistic' | 'defensive';
}

export interface PredictedMatch {
  stage: string;
  homeTeam: Team;
  awayTeam: Team;
  predictedHomeScore: number;
  predictedAwayScore: number;
  winProbability: number;
  keyPlayers: Player[];
  explanation: string;
}

export interface PredictionResponse {
  champion: Team;
  championProbability: number;
  confidence: number;
  path: PredictedMatch[];
  assumptions: string[];
}

export interface ChampionPredictionRecord {
  date: string;
  championTeamId: string;
  strategy: string;
  prediction: PredictionResponse;
  updatedAt: string;
}

export interface FifaRankingItem {
  rank: number;
  teamNameEn: string;
  teamId: string | null;
  countryCode: string;
  confederation: string;
  totalPoints: number;
  rankingMovement: number;
  prevRank: number;
  matches: number;
  pubDate: string;
}

export interface FifaRankingResponse {
  rankings: FifaRankingItem[];
  updatedAt: string;
  source: 'fifa-api' | 'cache' | 'fallback';
}

export interface WorldCupPayload {
  summaries: YearSummary[];
  teams: Team[];
  players: Player[];
  matches: Match[];
  goalkeepers: GoalkeeperStat[];
  dataStatus: DataStatusItem[];
}
