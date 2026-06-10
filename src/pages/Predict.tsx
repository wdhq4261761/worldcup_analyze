import { Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { GlassCard } from '@/components/GlassCard';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { ChampionPredictionRecord, PredictionResponse, Team } from '../../shared/types';

type TeamLogoMap = Record<string, { logoUrl: string | null; flagUrl: string | null }>;

const FlagIcon = ({ teamId, teamLogos }: { teamId: string; teamLogos: TeamLogoMap }) => {
  const flagUrl = teamLogos[teamId]?.flagUrl;
  if (!flagUrl) return null;
  return <img src={flagUrl} alt="" className="mr-1 inline-block h-5 w-5 rounded-sm object-cover align-middle" />;
};

export default function Predict() {
  const { user } = useAuth();
  const [teams, setTeams] = useState<Team[]>([]);
  const [selected, setSelected] = useState('');
  const [strategy, setStrategy] = useState('balanced');
  const [prediction, setPrediction] = useState<PredictionResponse | null>(null);
  const [todayRecord, setTodayRecord] = useState<ChampionPredictionRecord | null>(null);
  const [history, setHistory] = useState<ChampionPredictionRecord[]>([]);
  const [expandedHistory, setExpandedHistory] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(false);
  const [teamLogos, setTeamLogos] = useState<TeamLogoMap>({});

  useEffect(() => {
    api.teams(2026).then((items) => {
      setTeams(items);
      setSelected(items[0]?.id ?? '');
      api.teamLogos(2026).then(setTeamLogos).catch(() => {});
    });
  }, []);

  useEffect(() => {
    if (user?.role !== 'user') {
      setTodayRecord(null);
      setPrediction(null);
      setHistory([]);
      return;
    }
    Promise.all([api.todayChampionPrediction(), api.championPredictionHistory()]).then(([record, records]) => {
      setTodayRecord(record);
      setHistory(records);
      setPrediction(record?.prediction ?? null);
      if (record) {
        setSelected(record.championTeamId);
        setStrategy(record.strategy);
      }
    });
  }, [user]);

  const runPrediction = async () => {
    if (!selected || user?.role !== 'user' || todayRecord) return;
    setLoading(true);
    try {
      const record = await api.predict(selected, strategy);
      setTodayRecord(record);
      setPrediction(record.prediction);
      setHistory((current) => [record, ...current.filter((item) => item.date !== record.date)]);
      setExpandedHistory((current) => ({ ...current, [record.date]: true }));
    } finally {
      setLoading(false);
    }
  };

  const toggleHistory = (date: string) => {
    setExpandedHistory((current) => ({ ...current, [date]: !current[date] }));
  };

  const strategyLabel = (value: string) => {
    if (value === 'optimistic') return '进攻乐观';
    if (value === 'defensive') return '防守谨慎';
    return '均衡分析';
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm uppercase tracking-[0.4em] text-[#2D7D32]">Champion simulator</p>
        <h1 className="mt-3 text-4xl font-black">选择冠军国家，预测逐场比分</h1>
        <p className="mt-3 max-w-3xl text-[#333934]/80">预测会调用你的 glm-4.7 模型，并结合外网公开信息、2026 正式赛程、球队资料和球员名单。每个用户每天只能生成一次冠军预测。</p>
        {!user && (
          <div className="mt-5 rounded-3xl border border-[#E87C25]/25 bg-[#E87C25]/10 p-4 text-sm text-[#E87C25]">
            请先登录后再使用冠军预测。
            <Link to="/login" className="ml-2 font-black underline">去登录</Link>
          </div>
        )}
        {user?.role === 'admin' && (
          <div className="mt-5 rounded-3xl border border-red-300/20 bg-red-300/10 p-4 text-sm text-red-100">
            管理员账号只可管理后台，不能使用冠军预测。
          </div>
        )}
        {todayRecord && (
          <div className="mt-5 rounded-3xl border border-emerald-300/20 bg-emerald-300/10 p-4 text-sm text-[#2D7D32]">
            今天已完成冠军预测：{todayRecord.prediction.champion.nameCn}，生成时间 {new Date(todayRecord.updatedAt).toLocaleString('zh-CN')}。明天可再次分析。
          </div>
        )}
      </div>
      <GlassCard className="grid gap-4 md:grid-cols-[1fr_1fr_auto] md:items-end">
        <label className="block">
          <span className="text-sm text-[#333934]/65">选择冠军国家</span>
          <select disabled={Boolean(todayRecord)} value={selected} onChange={(event) => setSelected(event.target.value)} className="mt-2 w-full rounded-2xl border border-white/80 bg-white px-4 py-3 text-[#222] disabled:cursor-not-allowed disabled:opacity-60">
            {teams.map((team) => <option key={team.id} value={team.id}>{team.nameCn}</option>)}
          </select>
          {selected && teamLogos[selected]?.flagUrl && (
            <img src={teamLogos[selected].flagUrl} alt="" className="mt-2 inline-block h-6 w-6 rounded-sm object-cover" />
          )}
        </label>
        <label className="block">
          <span className="text-sm text-[#333934]/65">预测风格</span>
          <select disabled={Boolean(todayRecord)} value={strategy} onChange={(event) => setStrategy(event.target.value)} className="mt-2 w-full rounded-2xl border border-white/80 bg-white px-4 py-3 text-[#222] disabled:cursor-not-allowed disabled:opacity-60">
            <option value="balanced">均衡分析</option>
            <option value="optimistic">进攻乐观</option>
            <option value="defensive">防守谨慎</option>
          </select>
        </label>
        <button onClick={runPrediction} disabled={loading || !user || user.role !== 'user' || Boolean(todayRecord)} className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#E87C25] px-6 py-3 font-black text-white disabled:cursor-not-allowed disabled:opacity-60"><Sparkles size={18} /> {loading ? '模型分析中' : todayRecord ? '今日已预测' : '开始今日预测'}</button>
      </GlassCard>

      {loading && (
        <GlassCard>
          <p className="text-[#E87C25]">正在检索外网公开信息并调用 glm-4.7 生成冠军路径，请稍候...</p>
        </GlassCard>
      )}

      {user?.role === 'user' && (
        <GlassCard>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm uppercase tracking-[0.3em] text-[#2D7D32]">History</p>
              <h2 className="mt-2 text-2xl font-black">我的冠军预测记录</h2>
              <p className="mt-2 text-sm text-[#333934]/65">每天最多生成一次，历史结果会按时间保存，方便回顾。</p>
            </div>
            <span className="rounded-full bg-white/75 px-4 py-2 text-sm text-[#333934]/80">{history.length} 条记录</span>
          </div>
          <div className="mt-5 space-y-3">
            {!history.length && <p className="rounded-3xl bg-white/55 p-4 text-sm text-[#333934]/65">还没有冠军预测记录，完成今日预测后会显示在这里。</p>}
            {history.map((record) => {
              const expanded = !!expandedHistory[record.date];
              return (
                <div key={`${record.date}-${record.updatedAt}`} className="rounded-3xl border border-white/80 bg-white/75 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="text-xs text-[#333934]/50">预测时间：{new Date(record.updatedAt).toLocaleString('zh-CN')}</p>
                      <h3 className="mt-2 text-xl font-black text-[#E87C25]">{record.prediction.champion.nameCn}</h3>
                      <p className="mt-1 text-sm text-[#333934]/80">日期 {record.date} · {strategyLabel(record.strategy)} · 夺冠概率 {record.prediction.championProbability}% · 信心分 {record.prediction.confidence}</p>
                    </div>
                    <button onClick={() => toggleHistory(record.date)} className="rounded-full bg-white/75 px-4 py-2 text-sm font-black text-[#222] transition hover:bg-[#58B95F]/20">
                      {expanded ? '折叠详情' : '展开详情'}
                    </button>
                  </div>
                  {expanded && (
                    <div className="mt-4 space-y-4">
                      <div className="grid gap-3 md:grid-cols-2">
                        {record.prediction.assumptions.map((item) => (
                          <p key={item} className="rounded-2xl bg-white/[0.05] p-3 text-sm text-[#333934]/80">{item}</p>
                        ))}
                      </div>
                      <div className="grid gap-3">
                        {record.prediction.path.map((match) => (
                          <div key={`${record.date}-${match.stage}`} className="grid gap-3 rounded-2xl bg-white/55 p-4 md:grid-cols-[130px_1fr_110px] md:items-center">
                            <div>
                              <p className="text-xs text-[#2D7D32]">{match.stage}</p>
                              <p className="mt-1 text-2xl font-black text-[#E87C25]">{match.predictedHomeScore}:{match.predictedAwayScore}</p>
                            </div>
                            <div>
                              <p className="font-black"><FlagIcon teamId={match.homeTeam.id} teamLogos={teamLogos} />{match.homeTeam.nameCn} vs <FlagIcon teamId={match.awayTeam.id} teamLogos={teamLogos} />{match.awayTeam.nameCn}</p>
                              <p className="mt-1 text-sm leading-6 text-[#333934]/80">{match.explanation}</p>
                            </div>
                            <div className="rounded-2xl bg-[#58B95F]/10 p-3 text-center">
                              <p className="text-xs text-[#333934]/65">晋级胜率</p>
                              <p className="text-2xl font-black text-[#2D7D32]">{match.winProbability}%</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </GlassCard>
      )}

      {prediction && (
        <>
          <GlassCard className="grid gap-6 lg:grid-cols-[.7fr_1.3fr]">
            <div className="rounded-[2rem] bg-[#E87C25] p-6 text-white">
              <p className="text-sm font-bold">预测冠军</p>
              <h2 className="mt-2 text-5xl font-black">{prediction.champion.nameCn}</h2>
              <p className="mt-5 text-sm">夺冠概率</p>
              <p className="text-6xl font-black">{prediction.championProbability}%</p>
              <p className="mt-4 text-sm">模型信心分：{prediction.confidence}</p>
            </div>
            <div>
              <h3 className="text-2xl font-black">分析假设</h3>
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                {prediction.assumptions.map((item) => <p key={item} className="rounded-2xl bg-white/65 p-4 text-sm text-[#333934]/80">{item}</p>)}
              </div>
            </div>
          </GlassCard>

          <div className="grid gap-4">
            {prediction.path.map((match) => (
              <GlassCard key={match.stage} className="grid gap-5 lg:grid-cols-[180px_1fr_160px] lg:items-center">
                <div>
                  <p className="text-sm text-[#2D7D32]">{match.stage}</p>
                  <p className="mt-2 text-4xl font-black text-[#E87C25]">{match.predictedHomeScore} : {match.predictedAwayScore}</p>
                </div>
                <div>
              <h3 className="text-2xl font-black"><FlagIcon teamId={match.homeTeam.id} teamLogos={teamLogos} />{match.homeTeam.nameCn} vs <FlagIcon teamId={match.awayTeam.id} teamLogos={teamLogos} />{match.awayTeam.nameCn}</h3>
              <p className="mt-3 text-sm text-[#333934]/80">{match.explanation}</p>
              <p className="mt-3 text-sm text-[#E87C25]">关键球员：{match.keyPlayers.map((player) => player.name).join('、') || '暂无数据'}</p>
            </div>
                <div className="rounded-3xl bg-[#58B95F]/10 p-5 text-center">
                  <p className="text-sm text-[#333934]/80">晋级胜率</p>
                  <p className="mt-2 text-4xl font-black text-[#2D7D32]">{match.winProbability}%</p>
                </div>
              </GlassCard>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
