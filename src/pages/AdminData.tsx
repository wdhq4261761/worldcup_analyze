import { HardDrive, RefreshCw, UploadCloud, UsersRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { GlassCard } from '@/components/GlassCard';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { resolveTeamName } from '@/lib/matchLabels';
import type { AdminPredictionUser, AdminUserPredictionRow, DataStatusItem, DataSourceStatus, FifaRankingResponse, Team } from '../../shared/types';

export default function AdminData() {
  const { user } = useAuth();
  const [items, setItems] = useState<DataStatusItem[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [users, setUsers] = useState<AdminPredictionUser[]>([]);
  const [selectedUser, setSelectedUser] = useState<AdminPredictionUser | null>(null);
  const [predictions, setPredictions] = useState<AdminUserPredictionRow[]>([]);
  const [message, setMessage] = useState('');
  const [rankingData, setRankingData] = useState<FifaRankingResponse | null>(null);
  const [refreshingRankings, setRefreshingRankings] = useState(false);
  const [importingGoalkeepers, setImportingGoalkeepers] = useState(false);
  const [importingXg, setImportingXg] = useState(false);
  const [syncingLogos, setSyncingLogos] = useState(false);
  const [refreshingRadar, setRefreshingRadar] = useState(false);
  const [enrichingChineseNames, setEnrichingChineseNames] = useState(false);
  const [dataSourceStatuses, setDataSourceStatuses] = useState<DataSourceStatus[]>([]);

  useEffect(() => {
    if (user?.role !== 'admin') return;
    Promise.all([api.dataStatus(), api.adminUsers(), api.teams(2026)]).then(([statusData, userData, teamData]) => {
      setItems(statusData);
      setUsers(userData);
      setTeams(teamData);
    });
    api.rankings().then(setRankingData).catch(() => {});
    api.dataSourceStatus().then(setDataSourceStatuses).catch(() => {});
  }, [user]);

  const selectUser = async (item: AdminPredictionUser) => {
    setSelectedUser(item);
    setPredictions(await api.adminUserPredictions(item.id));
  };

  const recompute = async () => {
    const data = await api.adminRecompute();
    setMessage(data.message);
  };

  const refreshRankings = async () => {
    setRefreshingRankings(true);
    try {
      await api.adminRefreshRankings();
      const data = await api.rankings();
      setRankingData(data);
    } finally {
      setRefreshingRankings(false);
    }
  };

  const importGoalkeepers = async () => {
    setImportingGoalkeepers(true);
    try {
      const data = await api.adminImportGoalkeepers();
      setMessage(`门将数据导入完成，共导入 ${data.imported} 条记录`);
      const statusData = await api.dataStatus();
      setItems(statusData);
    } catch (error) {
      setMessage(`导入门将数据失败：${error instanceof Error ? error.message : '未知错误'}`);
    } finally {
      setImportingGoalkeepers(false);
    }
  };

  const importXg = async () => {
    setImportingXg(true);
    try {
      const data = await api.adminImportXg();
      setMessage(`xG 数据导入完成，共导入 ${data.imported} 条记录`);
      const statusData = await api.dataStatus();
      setItems(statusData);
    } catch (error) {
      setMessage(`导入 xG 数据失败：${error instanceof Error ? error.message : '未知错误'}`);
    } finally {
      setImportingXg(false);
    }
  };

  const syncLogos = async () => {
    setSyncingLogos(true);
    try {
      const data = await api.adminSyncLogos();
      setMessage(`队徽同步完成，共同步 ${data.synced} 条`);
    } catch (error) {
      setMessage(`同步队徽失败：${error instanceof Error ? error.message : '未知错误'}`);
    } finally {
      setSyncingLogos(false);
    }
  };

  const refreshRadar = async () => {
    setRefreshingRadar(true);
    try {
      const data = await api.adminRefreshRadar();
      setMessage(`雷达数据刷新完成：获取 ${data.fetched} 条，缓存 ${data.cached} 条，失败 ${data.failed} 条`);
    } catch (error) {
      setMessage(`刷新雷达数据失败：${error instanceof Error ? error.message : '未知错误'}`);
    } finally {
      setRefreshingRadar(false);
    }
  };

  const enrichChineseNamesAction = async () => {
    setEnrichingChineseNames(true);
    try {
      const data = await api.adminEnrichChineseNames();
      setMessage(`中文名扩充完成：共 ${data.total} 名球员，已有 ${data.alreadyHad} 个中文名，新找到 ${data.found} 个，未找到 ${data.notFound.length} 个`);
    } catch (error) {
      setMessage(`扩充中文名失败：${error instanceof Error ? error.message : '未知错误'}`);
    } finally {
      setEnrichingChineseNames(false);
    }
  };

  if (!user) {
    return (
      <GlassCard>
        <h1 className="text-3xl font-black">请先登录管理员账号</h1>
        <p className="mt-3 text-[#333934]/80">数据后台只对管理员开放。</p>
        <Link to="/login" className="mt-5 inline-flex rounded-full bg-[#E87C25] px-5 py-3 font-black text-white">去登录</Link>
      </GlassCard>
    );
  }

  if (user.role !== 'admin') {
    return (
      <GlassCard>
        <h1 className="text-3xl font-black">无权限访问</h1>
        <p className="mt-3 text-[#333934]/80">数据后台只对管理员开放，普通用户请使用每日预测。</p>
      </GlassCard>
    );
  }

  const sourceStatusColor = (source: DataSourceStatus) => {
    if (source.status === 'connected') return 'bg-[#2D7D32]/15 text-[#2D7D32]';
    if (source.status === 'error') return 'bg-red-400/15 text-red-200';
    if (source.status === 'not_configured') return 'bg-[#333934]/15 text-[#333934]/65';
    if (!source.available) return 'bg-[#E87C25]/15 text-[#E87C25]';
    return 'bg-[#2D7D32]/15 text-[#2D7D32]';
  };

  const sourceStatusLabel = (source: DataSourceStatus) => {
    if (source.status === 'connected') return '已连接';
    if (source.status === 'disconnected') return '未连接';
    if (source.status === 'error') return '错误';
    if (source.status === 'not_configured') return '未配置';
    return source.available ? '可用' : '不可用';
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm uppercase tracking-[0.4em] text-[#2D7D32]">Local admin</p>
        <h1 className="mt-3 text-4xl font-black">本地数据管理后台</h1>
      </div>
      <GlassCard className="grid gap-5 lg:grid-cols-[.9fr_1.1fr]">
        <div>
          <div className="flex items-center gap-3"><HardDrive className="text-[#E87C25]" /><h2 className="text-2xl font-black">本机存储</h2></div>
          <p className="mt-4 text-[#333934]/80">2022 球员名单与参赛统计来自 FIFA 官方 API 并保存到本机缓存，2022 完整赛程比分已内置，2026 正式 104 场赛程和每日更新已接入。</p>
          <button onClick={recompute} className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#E87C25] px-6 py-3 font-bold text-white"><UploadCloud size={18} /> 重新计算预测缓存</button>
          {message && <p className="mt-4 rounded-2xl bg-[#58B95F]/10 p-4 text-[#2D7D32]">{message}</p>}
        </div>
        <div className="rounded-3xl bg-[#F4F8EE]/85 p-5 text-sm text-[#333934]/80">
          <p className="font-bold text-[#222]">推荐补充文件：</p>
          <p className="mt-3">2022 球员缓存：data/players-2022-fifa.json</p>
          <p>data/imports/players-2026.csv</p>
        </div>
      </GlassCard>
      <div className="grid gap-4 md:grid-cols-2">
        {items.map((item) => (
          <GlassCard key={item.name}>
            <div className="flex items-center justify-between gap-4">
              <h3 className="text-lg font-black">{item.name}</h3>
              <span className="rounded-full bg-[#E87C25]/15 px-3 py-1 text-sm text-[#E87C25]">{item.status}</span>
            </div>
            <p className="mt-3 text-sm text-[#333934]/80">记录数：{item.records} · 更新：{item.updatedAt}</p>
            <p className="mt-3 text-sm text-[#333934]/65">{item.note}</p>
          </GlassCard>
        ))}
        <GlassCard>
          <div className="flex items-center justify-between gap-4">
            <h3 className="text-lg font-black">FIFA 排名</h3>
            <span className="rounded-full bg-[#2D7D32]/15 px-3 py-1 text-sm text-[#2D7D32]">{rankingData ? rankingData.source : '加载中'}</span>
          </div>
          <p className="mt-3 text-sm text-[#333934]/80">记录数：{rankingData ? rankingData.rankings.length : '-'} · 更新：{rankingData ? rankingData.updatedAt : '-'}</p>
          <p className="mt-3 text-sm text-[#333934]/65">FIFA 世界排名数据，来源于 FIFA 官方 API。</p>
          <button
            onClick={refreshRankings}
            disabled={refreshingRankings}
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#2D7D32] px-5 py-2 text-sm font-bold text-white transition hover:bg-[#256b28] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <RefreshCw size={16} className={refreshingRankings ? 'animate-spin' : ''} />
            {refreshingRankings ? '刷新中...' : '刷新排名'}
          </button>
        </GlassCard>
        <GlassCard>
          <div className="flex items-center justify-between gap-4">
            <h3 className="text-lg font-black">门将统计</h3>
            <span className="rounded-full bg-[#2D7D32]/15 px-3 py-1 text-sm text-[#2D7D32]">StatsBomb / FBref</span>
          </div>
          <p className="mt-3 text-sm text-[#333934]/80">门将高级数据（PSxG 等），来源于 StatsBomb 和 FBref。</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              onClick={importGoalkeepers}
              disabled={importingGoalkeepers}
              className="inline-flex items-center gap-2 rounded-full bg-[#2D7D32] px-5 py-2 text-sm font-bold text-white transition hover:bg-[#256b28] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <UploadCloud size={16} className={importingGoalkeepers ? 'animate-spin' : ''} />
              {importingGoalkeepers ? '导入中...' : '导入门将数据'}
            </button>
            <button
              onClick={importXg}
              disabled={importingXg}
              className="inline-flex items-center gap-2 rounded-full bg-[#E87C25] px-5 py-2 text-sm font-bold text-white transition hover:bg-[#d96f1f] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <UploadCloud size={16} className={importingXg ? 'animate-spin' : ''} />
              {importingXg ? '导入中...' : '导入 xG 数据'}
            </button>
          </div>
        </GlassCard>
        <GlassCard>
          <div className="flex items-center justify-between gap-4">
            <h3 className="text-lg font-black">API-Football 队徽</h3>
            <span className="rounded-full bg-[#2D7D32]/15 px-3 py-1 text-sm text-[#2D7D32]">API-Football</span>
          </div>
          <p className="mt-3 text-sm text-[#333934]/80">国家队队徽和国旗图片，来源于 API-Football。</p>
          <button
            onClick={syncLogos}
            disabled={syncingLogos}
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#2D7D32] px-5 py-2 text-sm font-bold text-white transition hover:bg-[#256b28] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <RefreshCw size={16} className={syncingLogos ? 'animate-spin' : ''} />
            {syncingLogos ? '同步中...' : '同步队徽'}
          </button>
        </GlassCard>
        <GlassCard>
          <div className="flex items-center justify-between gap-4">
            <h3 className="text-lg font-black">球员雷达数据</h3>
            <span className="rounded-full bg-[#E87C25]/15 px-3 py-1 text-sm text-[#E87C25]">API-Football</span>
          </div>
          <p className="mt-3 text-sm text-[#333934]/80">球员6维雷达图真实赛事统计数据（进攻/创造/防守/速度/体能/稳定），来源于 API-Football。</p>
          <p className="mt-2 text-xs text-[#333934]/50">需要配置 API_FOOTBALL_KEY 环境变量；免费版每日100次请求，48支球队约需48次。</p>
          <button
            onClick={refreshRadar}
            disabled={refreshingRadar}
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#E87C25] px-5 py-2 text-sm font-bold text-white transition hover:bg-[#d96f1f] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <RefreshCw size={16} className={refreshingRadar ? 'animate-spin' : ''} />
            {refreshingRadar ? '刷新中...' : '刷新雷达数据'}
          </button>
        </GlassCard>
        <GlassCard>
          <div className="flex items-center justify-between gap-4">
            <h3 className="text-lg font-black">球员中文名扩充</h3>
            <span className="rounded-full bg-[#2D7D32]/15 px-3 py-1 text-sm text-[#2D7D32]">中文维基百科</span>
          </div>
          <p className="mt-3 text-sm text-[#333934]/80">利用中文维基百科 API 批量查询 2026 世界杯球员中文名，补充静态对照表中缺失的条目。</p>
          <p className="mt-2 text-xs text-[#333934]/50">查询结果保存到数据库缓存，不修改源代码文件；请求间隔 200ms，约需数分钟完成。</p>
          <button
            onClick={enrichChineseNamesAction}
            disabled={enrichingChineseNames}
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#2D7D32] px-5 py-2 text-sm font-bold text-white transition hover:bg-[#256b28] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <RefreshCw size={16} className={enrichingChineseNames ? 'animate-spin' : ''} />
            {enrichingChineseNames ? '扩充中...' : '扩充中文名'}
          </button>
        </GlassCard>
      </div>

      <GlassCard>
        <div className="mb-5 flex items-center gap-3">
          <HardDrive className="text-[#2D7D32]" />
          <h2 className="text-2xl font-black">数据源状态</h2>
        </div>
        {dataSourceStatuses.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {dataSourceStatuses.map((source) => (
              <div key={source.name} className="rounded-3xl border border-white/80 bg-white/75 p-4">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-black">{source.name}</h3>
                  <span className={`rounded-full px-3 py-1 text-xs font-bold ${sourceStatusColor(source)}`}>
                    {sourceStatusLabel(source)}
                  </span>
                </div>
                <p className="mt-2 text-sm text-[#333934]/80">记录数：{source.records ?? source.recordCount}</p>
                {(source.lastSync ?? source.lastUpdated) && <p className="mt-1 text-sm text-[#333934]/65">上次同步：{source.lastSync ?? source.lastUpdated}</p>}
                {source.apiKeyConfigured != null && (
                  <p className="mt-1 text-sm text-[#333934]/65">API Key：{source.apiKeyConfigured ? '已配置' : '未配置'}</p>
                )}
                {source.note && <p className="mt-2 text-xs text-[#333934]/50">{source.note}</p>}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-[#333934]/65">数据源状态加载中...</p>
        )}
      </GlassCard>

      <GlassCard>
        <div className="mb-5 flex items-center gap-3">
          <UsersRound className="text-[#2D7D32]" />
          <h2 className="text-2xl font-black">用户预测管理</h2>
        </div>
        <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
          <div className="space-y-2">
            {users.filter((item) => item.role !== 'admin').map((item) => (
              <button
                key={item.id}
                onClick={() => selectUser(item)}
                className={`w-full rounded-2xl border px-4 py-3 text-left transition ${selectedUser?.id === item.id ? 'border-amber-300 bg-[#E87C25]/10' : 'border-white/80 bg-white/55 hover:bg-white/75'}`}
              >
                <p className="font-black text-[#222]">{item.username}</p>
                <p className="mt-1 text-xs text-[#333934]/65">预测 {item.predictionCount} 场 · 注册 {new Date(item.createdAt).toLocaleDateString('zh-CN')}</p>
              </button>
            ))}
            {!users.filter((item) => item.role !== 'admin').length && <p className="rounded-2xl bg-white/55 p-4 text-sm text-[#333934]/65">暂无普通用户。</p>}
          </div>
          <div className="overflow-hidden rounded-3xl border border-white/80">
            <div className="overflow-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-white/95 text-[#333934]/80">
                <tr>
                  <th className="px-4 py-3">比赛</th>
                  <th className="px-4 py-3">对阵</th>
                  <th className="px-4 py-3">预测比分</th>
                  <th className="px-4 py-3">实际比分</th>
                  <th className="px-4 py-3">结果</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {predictions.map((prediction) => (
                  <tr key={prediction.matchId} className="hover:bg-white/55">
                    <td className="px-4 py-4 text-[#333934]/80">{prediction.match.kickoffBeijing}</td>
                    <td className="px-4 py-4 font-semibold">{resolveTeamName(prediction.match.homeTeamId, teams)} vs {resolveTeamName(prediction.match.awayTeamId, teams)}</td>
                    <td className="px-4 py-4 text-[#E87C25]">{prediction.predictedHomeScore ?? '-'} : {prediction.predictedAwayScore ?? '-'}</td>
                    <td className="px-4 py-4 text-[#333934]/80">{prediction.actualHomeScore ?? '-'} : {prediction.actualAwayScore ?? '-'}</td>
                    <td className="px-4 py-4">
                      <span className={`rounded-full px-3 py-1 text-xs font-black ${prediction.resultStatus === '正确' ? 'bg-[#58B95F]/15 text-[#2D7D32]' : prediction.resultStatus === '错误' ? 'bg-red-400/15 text-red-200' : 'bg-white/75 text-[#333934]/80'}`}>
                        {prediction.resultStatus ?? '未结算'}
                      </span>
                    </td>
                  </tr>
                ))}
                {selectedUser && !predictions.length && (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-[#333934]/65">该用户暂无预测记录。</td>
                  </tr>
                )}
                {!selectedUser && (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-[#333934]/65">点击左侧用户名查看预测明细。</td>
                  </tr>
                )}
              </tbody>
            </table>
            </div>
          </div>
        </div>
      </GlassCard>
    </div>
  );
}
