// Surveys PointsBet competitions and proposes, per sport, the market(s) that are
// the headline match result (2-way head to head, or 3-way with a draw).
//
// Usage:  npx tsx pointsbet-market-survey.ts              # every sport
//         npx tsx pointsbet-market-survey.ts soccer mma   # named sports only
//
// Writes pointsbet-match-markets.ts (config) and pointsbet-market-survey.json (evidence).
// Discovery only: review the output, then match on exact eventClassId at runtime.

import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const BASE = 'https://pointsbet.com.au/api';
const DELAY_MS = 300;
const MAX_PAGES = 10;
const HEADERS = { accept: 'application/json', 'user-agent': 'Mozilla/5.0' };
const MARKET_ARRAYS = [
  'fixedOddsMarkets',
  'specialFixedOddsMarkets',
  'featuredInPlayFixedOddsMarkets',
  'featuredMarkets',
] as const;

export const SPORTS = [
  'american-football', 'aussie-rules', 'baseball', 'basketball', 'boxing', 'cricket',
  'curling', 'darts', 'e-sports', 'handball', 'ice-hockey', 'mma', 'motor-sports',
  'netball', 'rugby-league', 'rugby-union', 'soccer', 'table-tennis', 'tennis', 'volleyball',
];

type Shape = '2way' | '3way';

export interface Obs {
  eventClassId: number;
  eventClass: string;
  shape: Shape;
  includesOverTime: boolean;
  period: string | null;
  groupName: string;
  foundIn: string[];
  order: number;
  odds: string;
}

interface Sample {
  eventKey: string;
  eventName: string;
  competition: string;
  offers: Obs[];
  marketNames: string[]; // everything on the event, for diagnosing misses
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

/** Merge the market arrays; the same market can be listed in more than one. */
function allMarkets(event: any) {
  const byKey = new Map<string, { market: any; foundIn: string[] }>();
  for (const field of MARKET_ARRAYS) {
    for (const market of event[field] ?? []) {
      const hit = byKey.get(market.key);
      if (hit) hit.foundIn.push(field);
      else byKey.set(market.key, { market, foundIn: [field] });
    }
  }
  return [...byKey.values()];
}

/**
 * A result market's outcomes are named exactly after the two teams (plus Draw).
 * That rejects lines ("Perth Wildcats +4.5") and totals ("Over 190.5").
 * Don't use includesDraw: NBL head to head says true but has no draw outcome.
 */
export function shapeOf(market: any, event: any): Shape | null {
  const names: string[] = (market.outcomes ?? []).map((o: any) => norm(o.name));
  const home = norm(event.homeTeam);
  const away = norm(event.awayTeam);
  if (!home || !away || !names.includes(home) || !names.includes(away)) return null;
  if (names.length === 2) return '2way';
  if (names.length === 3 && names.some((n) => n === 'draw' || n === 'tie')) return '3way';
  return null;
}

export function observe(event: any): Obs[] {
  const out: Obs[] = [];
  for (const { market: m, foundIn } of allMarkets(event)) {
    if (m.isEventStarted || !m.isOpenForBetting) continue;
    if (m.period && m.period !== 'FT') continue; // halves, quarters
    if (!m.outcomes?.every((o: any) => o.isOpenForBetting && !o.isHidden && o.price > 1)) continue;
    const shape = shapeOf(m, event);
    if (!shape) continue;
    out.push({
      eventClassId: m.eventClassId,
      eventClass: m.eventClass,
      shape,
      includesOverTime: !!m.includesOverTime,
      period: m.period ?? null,
      groupName: m.groupName,
      foundIn,
      order: m.orderById ?? 999,
      odds: m.outcomes.map((o: any) => o.price.toFixed(2)).join(' / '),
    });
  }
  return out;
}

/** Group by (eventClassId, shape), then greedy set cover over the sampled events. */
export function choose(samples: Sample[]) {
  const stats = new Map<string, Obs & { events: Set<string> }>();
  for (const s of samples) {
    for (const o of s.offers) {
      const key = `${o.eventClassId}|${o.shape}`;
      if (!stats.has(key)) stats.set(key, { ...o, events: new Set() });
      stats.get(key)!.events.add(s.eventKey);
    }
  }
  const pool = [...stats.values()];
  const covered = new Set<string>();
  const chosen: typeof pool = [];
  const gain = (s: (typeof pool)[number]) => [...s.events].filter((e) => !covered.has(e)).length;
  for (;;) {
    // ties go to the market the site lists first (keeps e.g. Draw No Bet out)
    const best = pool
      .filter((s) => gain(s) > 0)
      .sort((a, b) => gain(b) - gain(a) || a.order - b.order)[0];
    if (!best) break;
    chosen.push(best);
    best.events.forEach((e) => covered.add(e));
  }
  return {
    chosen,
    others: pool.filter((s) => !chosen.includes(s)),
    uncovered: samples.filter((s) => !covered.has(s.eventKey)),
  };
}

// ---------- driver ----------

async function sampleSport(sport: string): Promise<Sample[]> {
  const index = await getJson(`${BASE}/v2/sports/${sport}/competitions`);
  const competitions: any[] = (index?.locales ?? [])
    .flatMap((l: any) => l.competitions ?? [])
    .filter((c: any) => c.numberOfPreMatchFixedOddsMarkets > 0 && !/futures|outright/i.test(c.name));

  const samples = new Map<string, Sample>();
  for (const comp of competitions) {
    for (let page = 1; page <= MAX_PAGES; page++) {
      const data = await getJson(`${BASE}/mes/v3/events/featured/competition/${comp.key}?page=${page}`);
      for (const ev of data?.events ?? []) {
        if (ev.isLive || !ev.homeTeam || !ev.awayTeam) continue; // pre-match head-to-heads only
        samples.set(ev.key, {
          eventKey: ev.key,
          eventName: ev.name,
          competition: comp.name,
          offers: observe(ev),
          marketNames: allMarkets(ev).map(({ market }) => market.eventClass),
        });
      }
      if (!data?.nextPage) break;
    }
  }
  console.log(`  ${competitions.length} competitions, ${samples.size} pre-match events`);
  return [...samples.values()];
}

async function main() {
  const wanted = process.argv.slice(2);
  const config: string[] = [];
  const evidence = [];

  for (const sport of wanted.length ? wanted : SPORTS) {
    console.log(`\n=== ${sport} ===`);
    const samples = await sampleSport(sport);
    if (!samples.length) continue;
    const { chosen, others, uncovered } = choose(samples);
    const review = chosen.length !== 1 || uncovered.length / samples.length > 0.1;

    console.table(
      [...chosen, ...others].map((s) => ({
        picked: chosen.includes(s),
        id: s.eventClassId,
        eventClass: s.eventClass,
        shape: s.shape,
        events: `${s.events.size}/${samples.length}`,
        OT: s.includesOverTime,
        foundIn: s.foundIn.join(', '),
        example: s.odds,
      })),
    );
    for (const u of uncovered.slice(0, 5)) {
      console.log(`  uncovered: ${u.eventName} [${u.competition}] has: ${u.marketNames.join(', ') || 'no markets'}`);
    }

    config.push(
      `  '${sport}': [${review ? ' // REVIEW' : ''}`,
      ...chosen.map(
        (s) =>
          `    { eventClassId: ${s.eventClassId}, shape: '${s.shape}', includesOverTime: ${s.includesOverTime} }, // ${s.eventClass}`,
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

  writeFileSync('pointsbet-market-survey.json', JSON.stringify(evidence, null, 2));
  writeFileSync(
    '../src/scraping/adapters/pointsbet/pointsbet-match-markets.ts',
    [
      "export interface MatchMarket { eventClassId: number; shape: '2way' | '3way'; includesOverTime: boolean }",
      '',
      'export const MATCH_MARKETS: Record<string, MatchMarket[]> = {',
      ...config,
      '};',
      '',
    ].join('\n'),
  );
  console.log('\nWrote pointsbet-match-markets.ts and pointsbet-market-survey.json');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
