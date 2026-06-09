import { HardDrive, UploadCloud, UsersRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { GlassCard } from '@/components/GlassCard';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { resolveTeamName } from '@/lib/matchLabels';
import type { AdminPredictionUser, AdminUserPredictionRow, DataStatusItem, Team } from '../../shared/types';

export default function AdminData() {
  const { user } = useAuth();
  const [items, setItems] = useState<DataStatusItem[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [users, setUsers] = useState<AdminPredictionUser[]>([]);
  const [selectedUser, setSelectedUser] = useState<AdminPredictionUser | null>(null);
  const [predictions, setPredictions] = useState<AdminUserPredictionRow[]>([]);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (user?.role !== 'admin') return;
    Promise.all([api.dataStatus(), api.adminUsers(), api.teams(2026)]).then(([statusData, userData, teamData]) => {
      setItems(statusData);
      setUsers(userData);
      setTeams(teamData);
    });
  }, [user]);

  const selectUser = async (item: AdminPredictionUser) => {
    setSelectedUser(item);
    setPredictions(await api.adminUserPredictions(item.id));
  };

  const recompute = async () => {
    const data = await api.adminRecompute();
    setMessage(data.message);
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
      </div>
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
