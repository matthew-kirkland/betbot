// Surveys a sample of Sportsbet events per sport and proposes the market(s) that
// are the headline match result (2-way, or 3-way with a draw).
//
// Usage:  npx tsx sportsbet-market-survey.ts                    # every sport
//         npx tsx sportsbet-market-survey.ts soccer basketball  # named sports only
//
// Writes sportsbet-match-markets.ts (config) and sportsbet-market-survey.json (evidence).

import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const BASE = 'https://www.sportsbet.com.au/apigw/sportsbook-sports/Sportsbook/Sports';
const HEADERS = { accept: 'application/json', 'user-agent': 'Mozilla/5.0' };
const DELAY_MS = 300;
const MIN_SAMPLE = 25; // raised if a sport has more competitions than this

export const SPORTSBET_COMPETITIONS: Record<string, number[]> = {
  american_football: [3073, 6034, 27948],
  afl: [4165],
  baseball: [33123],
  basketball: [
    2449, 2450, 6827, 2505, 2468, 6828, 4504, 9979, 6618, 9690, 10843, 12243, 12803, 13205,
    19252, 19389, 23432, 31892, 32030, 2463, 2470, 2473, 2488, 2494, 2506, 2517, 3304, 9981, 6927,
  ],
  boxing: [30045],
  cricket: [9305, 8483, 8022, 16728, 29058, 28761, 22311, 27328, 24690, 9821, 30929, 9608, 30931],
  darts: [6843],
  e_basketball: [31105],
  e_soccer: [32228],
  e_sports: [25376, 25914],
  handball: [11071, 18415, 25153, 1988, 1989, 1992, 1996, 2004],
  ice_hockey: [
    8934, 12617, 13072, 13095, 14557, 2981, 2983, 2984, 2985, 2986, 2987, 2988, 2992, 2993,
    3003, 29408,
  ],
  rugby_league: [3436, 23276, 3486, 3437],
  rugby_union: [2348, 22903, 2316, 2332, 27398, 2389],
  snooker: [7632, 3131, 3402],
  soccer: [
    718, 1029, 2915, 913, 980, 739, 1015, 18932, 727, 2609, 1066, 27333, 23351, 37107, 31981,
    726, 728, 919, 7344, 2634, 2635, 786, 816, 817, 11783, 897, 729, 733, 730, 731, 2630, 1016,
    1026, 876, 7117, 14451, 3668, 11555, 12141, 11978, 12084, 709, 12114, 12115, 7301, 18868,
    887, 888, 1064, 6646, 31774, 11879, 6648, 1023, 11874, 14493, 2948,
  ],
  table_tennis: [28074, 28908],
  tennis: [
    28876, 1148, 1107, 1147, 1451, 1452, 1466, 37121, 42222, 42225, 43122, 43146, 43344, 43384,
    44162, 44173, 44210, 44222, 44314, 44315,
  ],
  ufc: [35899],
  volleyball: [
    7025, 10218, 10490, 30135, 30136, 1968, 1970, 1975, 1977, 1982, 3174, 3389, 3510, 3672,
    3754, 3777,
  ],
};

type Shape = '2way' | '3way';

export interface Obs {
  marketSort: string;
  name: string;
  shape: Shape;
  sided: boolean; // selections carry resultType H and A
  displayOrder: number;
  odds: string;
}

interface Sample {
  eventId: number;
  eventName: string;
  offers: Obs[];
  marketNames: string[];
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const norm = (s: unknown) => String(s ?? '').trim().toLowerCase();

async function getJson(url: string, tries = 3): Promise<any | null> {
  for (let i = 1; i <= tries; i++) {
    await sleep(DELAY_MS * i);
    try {
      const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(15_000) });
      const text = await res.text();
      if (res.ok && text) return JSON.parse(text);
      console.warn(`  ${res.status} len=${text.length} ${url}`);
      if (res.status === 404) return null;
    } catch (e) {
      console.warn(`  ${(e as Error).message} ${url}`);
    }
  }
  return null;
}

// ---------- analysis (pure) ----------

/** Result-shaped markets on one event. */
export function observe(markets: any[], event: any): Obs[] {
  const teams = [norm(event.participant1), norm(event.participant2)];
  const found: Obs[] = [];
  for (const m of markets) {
    if (m.statusCode !== 'A' || /draw no bet/i.test(m.name)) continue;
    const sels: any[] = m.selections ?? [];
    if (!sels.every((s) => s.statusCode === 'A' && s.price?.winPrice > 1)) continue;
    if (sels.some((s) => s.unformattedHandicap !== undefined)) continue; // lines and totals
    const names = sels.map((s) => norm(s.name));
    if (!teams.every((t) => t && names.includes(t))) continue;
    const hasDraw = names.some((n) => n === 'draw' || n === 'the draw' || n === 'tie');
    const shape: Shape | null =
      sels.length === 2 ? '2way' : sels.length === 3 && hasDraw ? '3way' : null;
    if (!shape) continue;
    const types = sels.map((s) => s.resultType);
    found.push({
      marketSort: m.marketSort,
      name: m.name,
      shape,
      sided: types.includes('H') && types.includes('A'),
      displayOrder: m.displayOrder ?? 9999,
      odds: sels.map((s) => s.price.winPrice.toFixed(2)).join(' / '),
    });
  }
  // In the NBL sample only the full-match market is sided; period winners use '-'.
  // If nothing is sided, keep just the market the site lists first and flag it.
  const sided = found.filter((o) => o.sided);
  return sided.length ? sided : found.sort((a, b) => a.displayOrder - b.displayOrder).slice(0, 1);
}

/** Group by (marketSort, name, shape), then greedy set cover over the sampled events. */
export function choose(samples: Sample[]) {
  const stats = new Map<string, Obs & { events: Set<number> }>();
  for (const s of samples) {
    for (const o of s.offers) {
      const key = `${o.marketSort}|${o.name}|${o.shape}`;
      if (!stats.has(key)) stats.set(key, { ...o, events: new Set() });
      stats.get(key)!.events.add(s.eventId);
    }
  }
  const pool = [...stats.values()];
  const covered = new Set<number>();
  const chosen: typeof pool = [];
  const gain = (s: (typeof pool)[number]) => [...s.events].filter((e) => !covered.has(e)).length;
  for (;;) {
    const best = pool
      .filter((s) => gain(s) > 0)
      .sort((a, b) => gain(b) - gain(a) || a.displayOrder - b.displayOrder)[0];
    if (!best) break;
    chosen.push(best);
    best.events.forEach((e) => covered.add(e));
  }
  return {
    chosen,
    others: pool.filter((s) => !chosen.includes(s)),
    uncovered: samples.filter((s) => !covered.has(s.eventId)),
  };
}

// ---------- driver ----------

/** Round-robin across competitions so every competition is represented. */
async function sampleEvents(competitionIds: number[]): Promise<any[]> {
  const queues: any[][] = [];
  for (const id of competitionIds) {
    const events = await getJson(`${BASE}/Competitions/${id}/Events`);
    const usable = (Array.isArray(events) ? events : []).filter(
      (e) =>
        e.eventSort === 'MTCH' && !e.isFuture && !e.hasBIRStarted &&
        e.bettingStatus === 'PRICED' && e.participant1 && e.participant2,
    );
    if (usable.length) queues.push(usable);
  }
  const target = Math.max(MIN_SAMPLE, queues.length);
  const out: any[] = [];
  while (out.length < target && queues.some((q) => q.length)) {
    for (const q of queues) {
      const event = q.shift();
      if (event && out.length < target) out.push(event);
    }
  }
  return out;
}

async function main() {
  const wanted = process.argv.slice(2);
  const config: string[] = [];
  const evidence = [];

  for (const sport of wanted.length ? wanted : Object.keys(SPORTSBET_COMPETITIONS)) {
    console.log(`\n=== ${sport} ===`);
    const samples: Sample[] = [];
    for (const event of await sampleEvents(SPORTSBET_COMPETITIONS[sport] ?? [])) {
      const markets = await getJson(`${BASE}/Events/${event.id}/Markets`);
      if (!Array.isArray(markets)) continue;
      samples.push({
        eventId: event.id,
        eventName: event.name,
        offers: observe(markets, event),
        marketNames: markets.map((m) => m.name),
      });
    }
    if (!samples.length) {
      console.warn('  no events, skipping');
      continue;
    }

    const { chosen, others, uncovered } = choose(samples);
    const review =
      chosen.length !== 1 || chosen.some((c) => !c.sided) || uncovered.length / samples.length > 0.1;

    console.table(
      [...chosen, ...others].map((s) => ({
        picked: chosen.includes(s),
        marketSort: s.marketSort,
        name: s.name,
        shape: s.shape,
        sided: s.sided,
        events: `${s.events.size}/${samples.length}`,
        example: s.odds,
      })),
    );
    for (const u of uncovered.slice(0, 5)) {
      console.log(`  uncovered: ${u.eventName} (${u.eventId}) has: ${u.marketNames.slice(0, 10).join(', ')}`);
    }

    config.push(
      `  ${sport}: [${review ? ' // REVIEW' : ''}`,
      ...chosen.map(
        (s) =>
          `    { marketSort: ${JSON.stringify(s.marketSort)}, name: ${JSON.stringify(s.name)}, shape: '${s.shape}' },`,
      ),
      '  ],',
    );
    evidence.push({
      sport,
      sampled: samples.length,
      markets: chosen.map((s) => ({ ...s, events: s.events.size })),
      uncovered: uncovered.map(({ offers, ...u }) => u),
    });
  }

  writeFileSync('sportsbet-market-survey.json', JSON.stringify(evidence, null, 2));
  writeFileSync(
    '../src/scraping/adapters/sportsbet/sportsbet-match-markets.ts',
    [
      "export interface MatchMarket { marketSort: string; name: string; shape: '2way' | '3way' }",
      '',
      'export const MATCH_MARKETS: Record<string, MatchMarket[]> = {',
      ...config,
      '};',
      '',
    ].join('\n'),
  );
  console.log('\nWrote sportsbet-match-markets.ts and sportsbet-market-survey.json');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
