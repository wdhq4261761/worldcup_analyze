
import { Fragment, useEffect, useMemo, useState } from 'react';
import { Save, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { GlassCard } from '@/components/GlassCard';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { resolveTeamName } from '@/lib/matchLabels';
import type { DailyPrediction, Match, ScorePredictionAnalysis, Team } from '../../shared/types';

type Draft = {
  predictedHomeScore: string;
  predictedAwayScore: string;
};

const emptyDraft: Draft = { predictedHomeScore: '', predictedAwayScore: '' };

type TeamLogoMap = Record<string, { logoUrl: string | null; flagUrl: string | null }>;

const FlagIcon = ({ teamId, teamLogos }: { teamId: string; teamLogos: TeamLogoMap }) => {
  const flagUrl = teamLogos[teamId]?.flagUrl;
  if (!flagUrl) return null;
  return <img src={flagUrl} alt="" className="mr-1 inline-block h-5 w-5 rounded-sm object-cover align-middle" />;
};

export default function DailyPredictions() {
  const { user } = useAuth();
  const [teams, setTeams] = useState<Team[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);
  const [predictions, setPredictions] = useState<Record<string, DailyPrediction>>({});
  const [analyses, setAnalyses] = useState<Record<string, ScorePredictionAnalysis>>({});
  const [expandedAnalyses, setExpandedAnalyses] = useState<Record<string, boolean>>({});
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [savingId, setSavingId] = useState('');
  const [analyzingId, setAnalyzingId] = useState('');
  const [teamLogos, setTeamLogos] = useState<TeamLogoMap>({});

  useEffect(() => {
    const canLoadUserData = user?.role === 'user';
    Promise.all([
      api.teams(2026),
      api.matches(2026),
      canLoadUserData ? api.dailyPredictions() : Promise.resolve([]),
      canLoadUserData ? api.dailyPredictionAnalyses() : Promise.resolve([]),
    ]).then(([teamData, matchData, predictionData, analysisData]) => {
      const sortedMatches = matchData.slice().sort((a, b) => a.kickoffBeijing.localeCompare(b.kickoffBeijing));
      setTeams(teamData);
      setMatches(sortedMatches);
      const predictionMap = Object.fromEntries(predictionData.map((item) => [item.matchId, item]));
      const analysisMap = Object.fromEntries(analysisData.map((item) => [item.matchId, item]));
      setPredictions(predictionMap);
      setAnalyses(analysisMap);
      setDrafts(Object.fromEntries(sortedMatches.map((match) => {
        const prediction = predictionMap[match.id];
        return [match.id, {
          predictedHomeScore: prediction?.predictedHomeScore?.toString() ?? '',
          predictedAwayScore: prediction?.predictedAwayScore?.toString() ?? '',
        }];
      })));
      api.teamLogos(2026).then(setTeamLogos).catch(() => {});
    });
  }, [user]);

  const teamName = (teamId: string) => resolveTeamName(teamId, teams);
  const canAnalyzeMatch = (match: Match) => !match.homeTeamId.startsWith('slot:') && !match.awayTeamId.startsWith('slot:');
  const resultClass = (status?: DailyPrediction['resultStatus']) => {
    if (status === '正确') return 'bg-[#58B95F]/15 text-[#2D7D32]';
    if (status === '错误') return 'bg-red-400/15 text-red-200';
    return 'bg-white/75 text-[#333934]/80';
  };

  const groupedMatches = useMemo(() => {
    return matches.reduce<Record<string, Match[]>>((groups, match) => {
      const date = match.kickoffBeijing.slice(0, 10);
      groups[date] = [...(groups[date] ?? []), match];
      return groups;
    }, {});
  }, [matches]);
  const completedMatches = useMemo(() => matches.filter((match) => match.homeScore !== undefined && match.awayScore !== undefined).length, [matches]);

  const updateDraft = (matchId: string, patch: Partial<Draft>) => {
    if (user?.role === 'admin') return;
    setDrafts((current) => ({ ...current, [matchId]: { ...(current[matchId] ?? emptyDraft), ...patch } }));
  };

  const savePrediction = async (matchId: string) => {
    const draft = drafts[matchId] ?? emptyDraft;
    if (!user || user.role === 'admin') return;
    setSavingId(matchId);
    try {
      const saved = await api.saveDailyPrediction(matchId, {
        predictedHomeScore: draft.predictedHomeScore === '' ? undefined : Number(draft.predictedHomeScore),
        predictedAwayScore: draft.predictedAwayScore === '' ? undefined : Number(draft.predictedAwayScore),
      });
      setPredictions((current) => ({ ...current, [matchId]: saved }));
    } finally {
      setSavingId('');
    }
  };

  const analyzePrediction = async (matchId: string) => {
    if (!user || user.role === 'admin') return;
    if (analyses[matchId] && !window.confirm('这场比赛已经有智能预测结果，再次预测会刷新之前的数据，是否继续？')) {
      setExpandedAnalyses((current) => ({ ...current, [matchId]: true }));
      return;
    }
    setAnalyzingId(matchId);
    try {
      const analysis = await api.analyzeDailyPrediction(matchId);
      setAnalyses((current) => ({ ...current, [matchId]: analysis }));
      setExpandedAnalyses((current) => ({ ...current, [matchId]: true }));
    } catch (error) {
      const rawMessage = error instanceof Error ? error.message : '智能预测失败';
      let message = rawMessage;
      try {
        const parsed = JSON.parse(rawMessage) as { error?: string };
        message = parsed.error ?? rawMessage;
      } catch {
        // Keep the original message when the server does not return JSON.
      }
      window.alert(message);
    } finally {
      setAnalyzingId('');
    }
  };

  const toggleAnalysis = (matchId: string) => {
    setExpandedAnalyses((current) => ({ ...current, [matchId]: !current[matchId] }));
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm uppercase tracking-[0.4em] text-[#2D7D32]">Daily picks</p>
        <h1 className="mt-3 text-4xl font-black">每日比赛预测登记</h1>
        <p className="mt-3 max-w-3xl text-[#333934]/80">
          可以先点击“智能预测”查看两队情况、外网公开信息、建议比分和风险提示，再决定是否保存你的预测比分。每个用户每天最多可生成 20 次智能预测。
        </p>
        {!user && (
          <div className="mt-5 rounded-3xl border border-[#E87C25]/25 bg-[#E87C25]/10 p-4 text-sm text-[#E87C25]">
            请先登录后再填写比分和使用智能预测。每个用户只能看到自己的预测和智能分析结果。
            <Link to="/login" className="ml-2 font-black underline">去登录</Link>
          </div>
        )}
        {user?.role === 'admin' && (
          <div className="mt-5 rounded-3xl border border-red-300/20 bg-red-300/10 p-4 text-sm text-red-100">
            管理员账号只可管理数据后台，不能填写每日预测或使用智能预测。
            <Link to="/admin/data" className="ml-2 font-black underline">进入数据后台</Link>
          </div>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <GlassCard>
          <p className="text-sm text-[#333934]/65">赛程场次</p>
          <p className="mt-2 text-3xl font-black text-[#E87C25]">{matches.length}</p>
        </GlassCard>
        <GlassCard>
          <p className="text-sm text-[#333934]/65">已填写预测</p>
          <p className="mt-2 text-3xl font-black text-[#2D7D32]">{Object.keys(predictions).length}</p>
        </GlassCard>
        <GlassCard>
          <p className="text-sm text-[#333934]/65">比赛状态</p>
          <p className="mt-2 text-3xl font-black text-[#2D7D32]">{completedMatches}/{matches.length}</p>
          <p className="mt-1 text-sm text-[#333934]/65">已完赛</p>
        </GlassCard>
      </div>

      <div className="space-y-5">
        {Object.entries(groupedMatches).map(([date, items]) => (
          <GlassCard key={date}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-[0.3em] text-[#2D7D32]">Match day</p>
                <h2 className="mt-2 text-2xl font-black">{date}</h2>
              </div>
              <span className="rounded-full bg-white/75 px-4 py-2 text-sm text-[#333934]/80">{items.length} 场</span>
            </div>

            <div className="overflow-hidden rounded-3xl border border-white/80">
              <div className="overflow-auto">
                <table className="w-full min-w-[980px] text-left text-sm">
                  <thead className="bg-white/80 text-[#333934]/80">
                    <tr>
                      <th className="px-4 py-3">时间</th>
                      <th className="px-4 py-3">阶段</th>
                      <th className="px-4 py-3">对阵</th>
                      <th className="px-4 py-3">我的预测</th>
                      <th className="px-4 py-3">实际结果</th>
                      <th className="px-4 py-3">预测结果</th>
                      <th className="px-4 py-3">操作</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {items.map((match) => {
                      const draft = drafts[match.id] ?? emptyDraft;
                      const analysis = analyses[match.id];
                      const isExpanded = !!expandedAnalyses[match.id];
                      const canAnalyze = canAnalyzeMatch(match);
                      const actual = match.homeScore === undefined || match.awayScore === undefined ? '未进行' : `${match.homeScore} : ${match.awayScore}`;
                      const prediction = predictions[match.id];
                      return (
                        <Fragment key={match.id}>
                          <tr className="align-top hover:bg-white/55">
                            <td className="px-4 py-4 text-[#333934]/80">{match.kickoffBeijing.slice(11)}</td>
                            <td className="px-4 py-4"><span className="rounded-full bg-[#58B95F]/10 px-3 py-1 text-[#2D7D32]">{match.stage}</span></td>
                            <td className="px-4 py-4 font-semibold">
                              <FlagIcon teamId={match.homeTeamId} teamLogos={teamLogos} />{teamName(match.homeTeamId)} vs <FlagIcon teamId={match.awayTeamId} teamLogos={teamLogos} />{teamName(match.awayTeamId)}
                              {!canAnalyze && <p className="mt-2 text-xs text-[#333934]/50">对阵国家确认后开放智能预测</p>}
                            </td>
                            <td className="px-4 py-4">
                              <div className="flex items-center gap-2">
                                <input disabled={!user || user.role === 'admin'} aria-label="主队预测进球" type="number" min="0" value={draft.predictedHomeScore} onChange={(event) => updateDraft(match.id, { predictedHomeScore: event.target.value })} className="w-16 rounded-2xl border border-white/80 bg-white px-3 py-2 text-center text-[#222] disabled:cursor-not-allowed disabled:opacity-40" />
                                <span className="text-[#333934]/65">:</span>
                                <input disabled={!user || user.role === 'admin'} aria-label="客队预测进球" type="number" min="0" value={draft.predictedAwayScore} onChange={(event) => updateDraft(match.id, { predictedAwayScore: event.target.value })} className="w-16 rounded-2xl border border-white/80 bg-white px-3 py-2 text-center text-[#222] disabled:cursor-not-allowed disabled:opacity-40" />
                              </div>
                            </td>
                            <td className="px-4 py-4"><span className="rounded-full bg-[#E87C25]/10 px-3 py-1 text-[#E87C25]">{actual}</span></td>
                            <td className="px-4 py-4">
                              <span className={`rounded-full px-3 py-1 text-xs font-black ${resultClass(prediction?.resultStatus)}`}>
                                {prediction?.resultStatus ?? '未结算'}
                              </span>
                            </td>
                            <td className="space-y-2 px-4 py-4">
                              <button onClick={() => savePrediction(match.id)} disabled={savingId === match.id || !user || user.role === 'admin'} className="inline-flex w-24 items-center justify-center gap-2 rounded-full bg-[#E87C25] px-4 py-2 font-black text-white transition hover:bg-[#d96f1f] disabled:cursor-not-allowed disabled:opacity-40">
                                <Save size={15} />
                                {savingId === match.id ? '保存中' : '保存'}
                              </button>
                              <button
                                onClick={() => analyzePrediction(match.id)}
                                disabled={analyzingId === match.id || !canAnalyze || !user || user.role === 'admin'}
                                title={!user ? '登录后才能使用智能预测' : user.role === 'admin' ? '管理员账号不能使用每日预测' : canAnalyze ? '生成两队智能预测' : '32 强之后需要等对阵国家确认后才能预测'}
                                className={`inline-flex w-28 items-center justify-center gap-2 rounded-full px-4 py-2 font-black transition disabled:cursor-not-allowed ${canAnalyze ? 'bg-[#58B95F]/15 text-[#2D7D32] hover:bg-[#58B95F]/25 disabled:opacity-40' : 'bg-[#333934]/15 text-[#333934]/50'}`}
                              >
                                <Sparkles size={15} />
                                {analyzingId === match.id ? '分析中' : !user ? '登录后预测' : user.role === 'admin' ? '不可使用' : canAnalyze ? '智能预测' : '待确认球队'}
                              </button>
                              {analysis && canAnalyze && (
                                <button onClick={() => toggleAnalysis(match.id)} className="inline-flex w-28 items-center justify-center rounded-full bg-white/75 px-4 py-2 font-black text-[#333934] transition hover:bg-[#58B95F]/20">
                                  {isExpanded ? '折叠结果' : '展开结果'}
                                </button>
                              )}
                            </td>
                          </tr>
                          {analysis && isExpanded && canAnalyze && (
                            <tr className="bg-[#58B95F]/[0.04]">
                              <td colSpan={7} className="px-4 py-4">
                                <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white/55 px-4 py-3 text-sm text-[#333934]/80">
                                  <span>上次生成：{analysis.updatedAt ? new Date(analysis.updatedAt).toLocaleString('zh-CN') : '刚刚'}。再次点击“智能预测”会刷新这份结果。</span>
                                  <button onClick={() => toggleAnalysis(match.id)} className="rounded-full bg-white/75 px-3 py-1 text-xs font-bold text-[#333934]">收起</button>
                                </div>
                                <div className="grid gap-4 lg:grid-cols-[240px_1fr_1fr]">
                                  <div className="rounded-3xl bg-[#F4F8EE]/85 p-4">
                                    <p className="text-xs uppercase tracking-[0.25em] text-[#2D7D32]">{analysis.source}预测</p>
                                    <p className="mt-3 text-3xl font-black text-[#E87C25]">{analysis.predictedHomeScore}:{analysis.predictedAwayScore}</p>
                                    <p className="mt-2 text-sm text-[#333934]/80">置信度 {analysis.confidence}% · {analysis.shape}</p>
                                    <p className="mt-2 text-sm text-[#333934]/80">{analysis.verdict}</p>
                                    {analysis.context.publicInfo && (
                                      <p className="mt-3 rounded-2xl bg-sky-400/10 p-3 text-xs leading-5 text-sky-100">
                                        已参考外网公开信息
                                      </p>
                                    )}
                                    <button
                                      onClick={() => updateDraft(match.id, { predictedHomeScore: String(analysis.predictedHomeScore), predictedAwayScore: String(analysis.predictedAwayScore) })}
                                      className="mt-4 rounded-full bg-[#E87C25] px-4 py-2 text-xs font-black text-white"
                                    >
                                      填入这个比分
                                    </button>
                                  </div>
                                  <div className="rounded-3xl bg-[#F4F8EE]/85 p-4">
                                    <p className="font-black text-[#2D7D32]">两队情况</p>
                                    <div className="mt-3 space-y-2 text-sm leading-6 text-[#333934]/80">
                                      {analysis.reasons.map((reason) => <p key={reason}>- {reason}</p>)}
                                    </div>
                                    {analysis.context.publicInfo && (
                                      <div className="mt-4 max-h-32 overflow-auto rounded-2xl bg-sky-400/10 p-3 text-xs leading-5 text-sky-100">
                                        <p className="mb-1 font-black">外网公开信息参考</p>
                                        <p>{analysis.context.publicInfo}</p>
                                      </div>
                                    )}
                                  </div>
                                  <div className="rounded-3xl bg-[#F4F8EE]/85 p-4">
                                    <p className="font-black text-[#E87C25]">建议与风险</p>
                                    <p className="mt-3 rounded-2xl bg-[#E87C25]/10 p-3 text-sm leading-6 text-[#E87C25]">{analysis.recommendation}</p>
                                    <div className="mt-3 space-y-2 text-sm leading-6 text-[#333934]/80">
                                      {analysis.risks.map((risk) => <p key={risk}>- {risk}</p>)}
                                    </div>
                                    <div className="mt-4 flex flex-wrap gap-2">
                                      {analysis.alternatives.map((item) => (
                                        <span key={`${item.homeScore}-${item.awayScore}-${item.label}`} className="rounded-full bg-[#E87C25]/10 px-3 py-1 text-xs text-[#E87C25]" title={item.reason}>
                                          {item.label}：{item.homeScore}:{item.awayScore}
                                        </span>
                                      ))}
                                    </div>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </GlassCard>
        ))}
      </div>
    </div>
  );
}
