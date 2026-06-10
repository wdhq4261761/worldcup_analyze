import { resolveTeamName } from '@/lib/matchLabels';
import type { Match, Team } from '../../shared/types';

type TeamLogoMap = Record<string, { logoUrl: string | null; flagUrl: string | null }>;

export default function MatchTable({ matches, teams, showLogos = false, teamLogos }: { matches: Match[]; teams: Team[]; showLogos?: boolean; teamLogos?: TeamLogoMap }) {
  const teamName = (id: string) => resolveTeamName(id, teams);
  const resultLabel = (match: Match) => {
    if (match.winnerTeamId) return teamName(match.winnerTeamId);
    if (match.homeScore !== undefined && match.awayScore !== undefined && match.homeScore === match.awayScore) return '平局';
    return '未产生';
  };

  const FlagIcon = ({ teamId }: { teamId: string }) => {
    if (!showLogos || !teamLogos?.[teamId]?.flagUrl) return null;
    return <img src={teamLogos[teamId].flagUrl} alt="" className="mr-1 inline-block h-5 w-5 rounded-sm object-cover" />;
  };

  return (
    <div className="overflow-hidden rounded-3xl border border-white/80">
      <div className="max-h-[560px] overflow-auto">
        <table className="w-full min-w-[980px] text-left text-sm">
          <thead className="sticky top-0 bg-white/95 text-[#333934]/80">
            <tr>
              <th className="px-4 py-3">时间（北京时间）</th>
              <th className="px-4 py-3">阶段</th>
              <th className="px-4 py-3">对阵</th>
              <th className="px-4 py-3">比分</th>
              <th className="px-4 py-3">胜者/晋级</th>
              <th className="px-4 py-3">赛场/备注</th>
              <th className="px-4 py-3">状态</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {matches.map((match) => (
              <tr key={match.id} className="hover:bg-white/55">
                <td className="px-4 py-4 text-[#333934]/80">{match.kickoffBeijing}</td>
                <td className="px-4 py-4"><span className="whitespace-nowrap rounded-full bg-[#58B95F]/10 px-3 py-1 text-[#2D7D32]">{match.stage.replace('32 强', '32强').replace('16 强', '16强')}</span></td>
                <td className="px-4 py-4 font-semibold"><span className="whitespace-nowrap"><FlagIcon teamId={match.homeTeamId} />{teamName(match.homeTeamId)} vs <FlagIcon teamId={match.awayTeamId} />{teamName(match.awayTeamId)}</span></td>
                <td className="px-4 py-4 text-lg font-black text-[#E87C25]">{match.homeScore ?? '-'} : {match.awayScore ?? '-'}</td>
                <td className="px-4 py-4 text-[#333934]/80">{resultLabel(match)}</td>
                <td className="px-4 py-4 text-[#333934]/80">{match.venue ?? '未公布'}</td>
                <td className="px-4 py-4 text-[#333934]/80">{match.dataStatus}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
