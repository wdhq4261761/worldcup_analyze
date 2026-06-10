import ReactECharts from 'echarts-for-react';
import type { RadarValues } from '../../shared/types';

const labels = ['进攻', '创造', '防守', '速度', '体能', '稳定'];

export default function RadarChart({ radar, height = 240 }: { radar?: RadarValues; height?: number }) {
  if (!radar) {
    return (
      <div style={{ height }} className="flex items-center justify-center rounded-2xl bg-white/40 text-sm text-[#333934]/50">
        暂无真实赛事数据
      </div>
    );
  }
  const values = [radar.attack, radar.creativity, radar.defense, radar.speed, radar.stamina, radar.consistency];
  return (
    <ReactECharts
      style={{ height }}
      option={{
        backgroundColor: 'transparent',
        tooltip: {},
        radar: {
          radius: '66%',
          indicator: labels.map((name) => ({ name, max: 100 })),
          axisName: { color: '#cbd5e1', fontSize: 12 },
          splitLine: { lineStyle: { color: 'rgba(255,255,255,.16)' } },
          splitArea: { areaStyle: { color: ['rgba(22,163,74,.04)', 'rgba(245,196,81,.04)'] } },
          axisLine: { lineStyle: { color: 'rgba(255,255,255,.16)' } },
        },
        series: [{
          type: 'radar',
          data: [{ value: values, name: '能力值' }],
          areaStyle: { color: 'rgba(22,163,74,.28)' },
          lineStyle: { color: '#f5c451', width: 3 },
          itemStyle: { color: '#f5c451' },
        }],
      }}
    />
  );
}
