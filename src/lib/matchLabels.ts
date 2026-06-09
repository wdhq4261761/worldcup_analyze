import type { Team } from '../../shared/types';

export function translateMatchSlot(value: string) {
  if (!value.startsWith('slot:')) return value;
  return value
    .slice(5)
    .replace(/^1st Group ([A-L])$/, '$1组第1名')
    .replace(/^2nd Group ([A-L])$/, '$1组第2名')
    .replace(/^Best 3rd \(([^)]+)\)$/, (_match, groups: string) => `${groups.replace(/\//g, '/')}组成绩最好的第3名`)
    .replace(/^Winner M(\d+)$/, '第$1场胜者')
    .replace(/^Loser M(\d+)$/, '第$1场负者');
}

export function resolveTeamName(teamId: string, teams: Team[]) {
  return teams.find((team) => team.id === teamId)?.nameCn ?? translateMatchSlot(teamId);
}
