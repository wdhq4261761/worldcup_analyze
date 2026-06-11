import { useEffect, useState } from 'react';
import type { Player, Team, TeamHistoricalStats } from '../../shared/types';
import { api } from '@/lib/api';
import RadarChart from './RadarChart';

export default function TeamPanel({ team, players, flagUrl }: { team: Team; players: Player[]; flagUrl?: string }) {
  const [selectedPlayerId, setSelectedPlayerId] = useState('');
  const [historicalStats, setHistoricalStats] = useState<TeamHistoricalStats | null>(null);
  const [historicalLoading, setHistoricalLoading] = useState(false);
  const [historicalError, setHistoricalError] = useState(false);

  useEffect(() => {
    setSelectedPlayerId(players[0]?.id ?? '');
  }, [players]);

  useEffect(() => {
    if (!team.nameEn) return;
    setHistoricalLoading(true);
    setHistoricalError(false);
    api.historicalWinRate(team.nameEn)
      .then((data) => setHistoricalStats(data))
      .catch(() => setHistoricalError(true))
      .finally(() => setHistoricalLoading(false));
  }, [team.nameEn]);

  const selectedPlayer = players.find((player) => player.id === selectedPlayerId) ?? players[0];
  const positionText: Record<Player['position'], string> = {
    GK: '门将',
    DF: '后卫',
    MF: '中场',
    FW: '前锋',
  };

  return (
    <div className="space-y-5">
      <section className="rounded-3xl border border-white/80 bg-white/75 p-5">
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-[#2D7D32]">{team.confederation} · {team.groupName}</p>
          <h3 className="mt-2 text-3xl font-black">
            {flagUrl && <img src={flagUrl} alt="" className="mr-2 inline-block h-8 w-8 rounded object-cover" />}
            {team.nameCn} 纵览
          </h3>
          <p className="mt-3 text-sm leading-6 text-[#333934]/80">{team.style}</p>
          <div className="mt-5 grid grid-cols-2 gap-3 text-center md:grid-cols-4">
            <div className="rounded-2xl bg-white/65 p-3">
              <p className="text-xs text-[#333934]/65">强度</p>
              <p className="text-xl font-black text-[#E87C25]">{team.strength}</p>
            </div>
            <div className="rounded-2xl bg-white/65 p-3">
              <p className="text-xs text-[#333934]/65">球员</p>
              <p className="text-xl font-black text-[#2D7D32]">{players.length}</p>
            </div>
            <div className="rounded-2xl bg-white/65 p-3">
              <p className="text-xs text-[#333934]/65">FIFA 排名</p>
              {team.fifaRank ? (
                <p className="text-xl font-black text-[#2D7D32]">
                  WR{team.fifaRank}
                  {team.rankingMovement != null && (
                    <span className="ml-1 text-sm font-semibold">
                      {team.rankingMovement > 0 && <span className="text-green-600">(↑{team.rankingMovement}, 上期第{team.fifaRank + team.rankingMovement})</span>}
                      {team.rankingMovement < 0 && <span className="text-red-600">(↓{Math.abs(team.rankingMovement)}, 上期第{team.fifaRank + team.rankingMovement})</span>}
                      {team.rankingMovement === 0 && <span className="text-gray-500">(→ 不变)</span>}
                    </span>
                  )}
                </p>
              ) : (
                <p className="text-xl font-black text-[#2D7D32]">待补充</p>
              )}
            </div>
            <div className="rounded-2xl bg-white/65 p-3">
              <p className="text-xs text-[#333934]/65">世界杯次数</p>
              <p className="text-xl font-black text-[#E87C25]">{team.worldCupAppearances ?? '待补充'}</p>
            </div>
          </div>
        </div>
      </section>

      {historicalLoading && (
        <section className="rounded-3xl border border-white/80 bg-white/75 p-5">
          <p className="text-sm text-[#333934]/65">历史战绩加载中...</p>
        </section>
      )}

      {historicalError && (
        <section className="rounded-3xl border border-white/80 bg-white/75 p-5">
          <p className="text-sm text-[#333934]/65">历史战绩数据暂不可用</p>
        </section>
      )}

      {historicalStats && !historicalLoading && !historicalError && (
        <section className="rounded-3xl border border-white/80 bg-white/75 p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-[0.3em] text-[#2D7D32]">Historical record</p>
              <h4 className="mt-2 text-2xl font-black">历史战绩</h4>
            </div>
            <span className="rounded-full bg-[#58B95F]/10 px-3 py-1 text-xs text-[#2D7D32]">Kaggle Fjelstul Database</span>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-3 text-center md:grid-cols-4">
            <div className="rounded-2xl bg-white/65 p-3">
              <p className="text-xs text-[#333934]/65">参赛次数</p>
              <p className="text-xl font-black text-[#E87C25]">{historicalStats.appearances}</p>
            </div>
            <div className="rounded-2xl bg-white/65 p-3">
              <p className="text-xs text-[#333934]/65">历史胜率</p>
              <p className="text-xl font-black text-[#2D7D32]">{(historicalStats.winRate * 100).toFixed(1)}%</p>
            </div>
            <div className="rounded-2xl bg-white/65 p-3">
              <p className="text-xs text-[#333934]/65">场均进球</p>
              <p className="text-xl font-black text-[#E87C25]">{historicalStats.goalsForAvg.toFixed(2)}</p>
            </div>
            <div className="rounded-2xl bg-white/65 p-3">
              <p className="text-xs text-[#333934]/65">场均失球</p>
              <p className="text-xl font-black text-[#333934]/80">{historicalStats.goalsAgainstAvg.toFixed(2)}</p>
            </div>
          </div>
        </section>
      )}

      <section className="grid gap-5 xl:grid-cols-[.9fr_1.1fr]">
        <div className="rounded-3xl border border-white/80 bg-white/75 p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-[0.3em] text-[#2D7D32]">Squad</p>
              <h4 className="mt-2 text-2xl font-black">全部球员</h4>
            </div>
            <span className="rounded-full bg-[#58B95F]/10 px-3 py-1 text-sm text-[#2D7D32]">{players.length} 人</span>
          </div>
          <div className="mt-5 max-h-[560px] space-y-3 overflow-auto pr-1">
            {players.length ? players.map((player) => (
              <button
                key={player.id}
                onClick={() => setSelectedPlayerId(player.id)}
                className={`w-full rounded-2xl p-4 text-left transition ${selectedPlayer?.id === player.id ? 'bg-[#E87C25] text-white' : 'bg-white/65 hover:bg-white/[0.1]'}`}
              >
                <div className="flex items-center justify-between gap-3">
                  <span>
                    <span className="block font-bold">
                      {player.nameCn && player.nameCn !== player.name ? player.nameCn : player.name}
                    </span>
                    {player.nameCn && player.nameCn !== player.name && <span className="mt-1 block text-xs opacity-70">{player.name}</span>}
                  </span>
                  <span className={`rounded-full px-2 py-1 text-xs ${selectedPlayer?.id === player.id ? 'bg-white/10' : 'bg-[#58B95F]/10 text-[#2D7D32]'}`}>{positionText[player.position]}</span>
                </div>
                <p className="mt-2 text-xs opacity-75">
                  进球 {player.goals} · 助攻 {player.assists} · 出场 {player.appearances}
                  {player.marketValue && <span className="ml-2 rounded-full bg-[#E87C25]/10 px-2 py-0.5 text-[#E87C25]">{player.marketValue.replace('万欧元', '')}万欧</span>}
                </p>
              </button>
            )) : (
              <div className="rounded-2xl bg-white/65 p-5 text-sm text-[#333934]/80">
                该国家的完整球员名单还在等待来源解析，当前先展示国家基础信息。
              </div>
            )}
          </div>
        </div>

        <div className="rounded-3xl border border-white/80 bg-white/75 p-5">
          {selectedPlayer ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs uppercase tracking-[0.3em] text-[#2D7D32]">Player detail</p>
                  <h4 className="mt-2 text-3xl font-black">
                    {selectedPlayer.nameCn && selectedPlayer.nameCn !== selectedPlayer.name ? selectedPlayer.nameCn : selectedPlayer.name}
                  </h4>
                  {selectedPlayer.nameCn && selectedPlayer.nameCn !== selectedPlayer.name && <p className="mt-1 text-sm text-[#333934]/65">{selectedPlayer.name}</p>}
                  <p className="mt-2 text-sm text-[#333934]/65">{positionText[selectedPlayer.position]} · {team.nameCn}</p>
                </div>
                <span className="rounded-full bg-[#E87C25] px-4 py-2 text-sm font-black text-white">{selectedPlayer.position}</span>
              </div>
              <div className="mt-5 grid grid-cols-[1fr_1fr_1fr_1.3fr] gap-3 text-center">
                <div className="rounded-2xl bg-white/65 p-3">
                  <p className="text-xs text-[#333934]/65">进球</p>
                  <p className="text-2xl font-black text-[#E87C25]">{selectedPlayer.goals}</p>
                </div>
                <div className="rounded-2xl bg-white/65 p-3">
                  <p className="text-xs text-[#333934]/65">助攻</p>
                  <p className="text-2xl font-black text-[#2D7D32]">{selectedPlayer.assists}</p>
                </div>
                <div className="rounded-2xl bg-white/65 p-3">
                  <p className="text-xs text-[#333934]/65">出场</p>
                  <p className="text-2xl font-black text-sky-200">{selectedPlayer.appearances}</p>
                </div>
                <div className="rounded-2xl bg-white/65 p-3">
                  <p className="text-xs text-[#333934]/65 whitespace-nowrap">身价(万欧)</p>
                  <p className="text-2xl font-black text-[#E87C25]">{selectedPlayer.marketValue ? selectedPlayer.marketValue.replace('万欧元', '') : '-'}</p>
                </div>
              </div>
              <RadarChart radar={selectedPlayer.radar} height={320} />
              {selectedPlayer.note && <p className="rounded-2xl bg-[#E87C25]/10 p-4 text-sm text-[#E87C25]">{selectedPlayer.note}</p>}
            </>
          ) : (
            <div className="grid min-h-[420px] place-items-center rounded-3xl bg-white/55 p-6 text-center text-[#333934]/80">
              选择左侧球员后，这里会展示球员数据和雷达图。
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
