import ReactECharts from 'echarts-for-react';
import { useEffect, useState } from 'react';
import { GlassCard } from '@/components/GlassCard';
import { api } from '@/lib/api';
import type { GoalkeeperStat, Team } from '../../shared/types';

export default function Goalkeepers() {
  const [items, setItems] = useState<GoalkeeperStat[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);

  useEffect(() => {
    Promise.all([api.goalkeepers(), api.teams()]).then(([gks, teamData]) => {
      setItems(gks);
      setTeams(teamData);
    });
  }, []);

  const teamName = (id: string) => teams.find((team) => team.id === id)?.nameCn ?? id;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm uppercase tracking-[0.4em] text-[#2D7D32]">Goalkeeper index</p>
        <h1 className="mt-3 text-4xl font-black">门将扑救数据</h1>
      </div>
      <GlassCard>
        <ReactECharts
          style={{ height: 420 }}
          option={{
            tooltip: {},
            grid: { left: 80, right: 40, top: 30, bottom: 60 },
            xAxis: { type: 'category', data: items.map((item) => item.playerName), axisLabel: { color: '#cbd5e1', rotate: 18 } },
            yAxis: { type: 'value', axisLabel: { color: '#cbd5e1' }, splitLine: { lineStyle: { color: 'rgba(255,255,255,.1)' } } },
            series: [{ type: 'bar', data: items.map((item) => item.saves), itemStyle: { color: '#f5c451', borderRadius: [10, 10, 0, 0] } }],
          }}
        />
      </GlassCard>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {items.map((item) => (
          <GlassCard key={item.id}>
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xl font-black">{item.playerName}</h3>
                <p className="mt-1 text-sm text-[#333934]/65">{teamName(item.teamId)}</p>
              </div>
              <span className="rounded-2xl bg-[#58B95F] px-4 py-2 font-black text-[#222]">{item.saves}</span>
            </div>
            <div className="mt-5 grid grid-cols-3 gap-3 text-center">
              <div className="rounded-2xl bg-white/65 p-3"><p className="text-xs text-[#333934]/65">失球</p><p className="font-black">{item.goalsConceded}</p></div>
              <div className="rounded-2xl bg-white/65 p-3"><p className="text-xs text-[#333934]/65">零封</p><p className="font-black">{item.cleanSheets}</p></div>
              <div className="rounded-2xl bg-white/65 p-3"><p className="text-xs text-[#333934]/65">扑救率</p><p className="font-black">{item.saveRate}%</p></div>
            </div>
          </GlassCard>
        ))}
      </div>
    </div>
  );
}
