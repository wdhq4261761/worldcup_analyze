import { fetchWcTeams, initApiFootballSource, type ApiFootballTeam } from './apiFootballSource.js';
import { findCountryCodeByTeamName } from './fifaCountryCodeMap.js';
import { getWorldCup2026Teams } from './worldcup2026Source.js';

// ── FIFA 3-letter code → ISO 3166-1 alpha-2 code (for flagcdn.com) ─────

const fifaToIso2: Record<string, string> = {
  MEX: 'mx', RSA: 'za', KOR: 'kr', CZE: 'cz', CAN: 'ca', BIH: 'ba',
  QAT: 'qa', SUI: 'ch', BRA: 'br', MAR: 'ma', HAI: 'ht', SCO: 'gb-sct',
  USA: 'us', PAR: 'py', AUS: 'au', TUR: 'tr', GER: 'de', CUW: 'cw',
  CIV: 'ci', ECU: 'ec', NED: 'nl', JPN: 'jp', SWE: 'se', TUN: 'tn',
  BEL: 'be', EGY: 'eg', IRN: 'ir', NZL: 'nz', ESP: 'es', CPV: 'cv',
  KSA: 'sa', URU: 'uy', FRA: 'fr', SEN: 'sn', IRQ: 'iq', NOR: 'no',
  ARG: 'ar', ALG: 'dz', AUT: 'at', JOR: 'jo', POR: 'pt', COD: 'cd',
  UZB: 'uz', COL: 'co', ENG: 'gb-eng', CRO: 'hr', GHA: 'gh', PAN: 'pa',
  // 2022-only
  WAL: 'gb-wls', POL: 'pl', DEN: 'dk', CRC: 'cr', SRB: 'rs', CMR: 'cm',
};

// ── Logo cache ────────────────────────────────────────────────────────

interface LogoEntry {
  teamId: string;
  logoUrl: string | null;
  flagUrl: string | null;
  updatedAt: string;
}

const logoCache = new Map<string, LogoEntry>();

// ── Flag URL (flagcdn.com, stable CDN) ────────────────────────────────

function getFlagUrl(countryCode: string): string {
  const iso2 = fifaToIso2[countryCode];
  if (iso2) return `https://flagcdn.com/w80/${iso2}.png`;
  // Fallback to FIFA flag API
  return `https://api.fifa.com/api/v3/picture/flags-sq-2/${countryCode}`;
}

// ── Public API ────────────────────────────────────────────────────────

export function getTeamLogo(teamId: string): { logoUrl: string | null; flagUrl: string | null } {
  // Check cache first
  const cached = logoCache.get(teamId);
  if (cached) {
    return { logoUrl: cached.logoUrl, flagUrl: cached.flagUrl };
  }

  // Try to generate flag URL from country code
  const allTeams = getWorldCup2026Teams();
  const team = allTeams.find((t) => t.id === teamId);
  if (team) {
    const countryCode = findCountryCodeByTeamName(team.nameEn);
    const flagUrl = countryCode ? getFlagUrl(countryCode) : null;

    // Cache the result
    const entry: LogoEntry = {
      teamId,
      logoUrl: null,
      flagUrl,
      updatedAt: new Date().toISOString(),
    };
    logoCache.set(teamId, entry);

    return { logoUrl: null, flagUrl };
  }

  return { logoUrl: null, flagUrl: null };
}

export async function syncAllLogos(): Promise<{
  synced: number;
  failed: number;
  errors: string[];
}> {
  const result = { synced: 0, failed: 0, errors: [] as string[] };

  initApiFootballSource();

  let apiTeams: ApiFootballTeam[] | null = null;
  try {
    apiTeams = await fetchWcTeams();
  } catch (error) {
    result.errors.push(`API-Football fetch failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }

  const allTeams = getWorldCup2026Teams();

  for (const team of allTeams) {
    const countryCode = findCountryCodeByTeamName(team.nameEn);
    const flagUrl = countryCode ? getFlagUrl(countryCode) : null;

    // Try to find matching API-Football team
    let logoUrl: string | null = null;
    if (apiTeams) {
      const match = apiTeams.find(
        (at) => at.name.toLowerCase() === team.nameEn.toLowerCase()
          || at.name.toLowerCase().includes(team.nameEn.toLowerCase())
          || team.nameEn.toLowerCase().includes(at.name.toLowerCase()),
      );
      if (match) {
        logoUrl = match.logo;
      }
    }

    // Priority: API-Football logo → FIFA flag
    const finalLogoUrl = logoUrl ?? flagUrl;

    const entry: LogoEntry = {
      teamId: team.id,
      logoUrl,
      flagUrl,
      updatedAt: new Date().toISOString(),
    };
    logoCache.set(team.id, entry);

    if (finalLogoUrl) {
      result.synced++;
    } else {
      result.failed++;
      result.errors.push(`No logo found for ${team.nameEn}`);
    }
  }

  return result;
}

export function getLogoCacheStatus(): {
  cached: number;
  total: number;
} {
  const allTeams = getWorldCup2026Teams();
  return {
    cached: logoCache.size,
    total: allTeams.length,
  };
}
