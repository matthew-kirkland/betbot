// Samples events per sport from Kambi and infers which "Match" betOffer is the
// headline result market (the one to whitelist in the scraper).
//
// Usage:  npx tsx market-survey.ts              # every sport in SPORTS
//         npx tsx market-survey.ts football     # just one or more named sports
//
// Discovery only: it uses fuzzy signals (MAIN tag, coverage, shape, margin) to
// PROPOSE criterion IDs. Review the output, then freeze the IDs into config and
// match on exact IDs at runtime.

import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const BASE = 'https://ap.offering-api.kambicdn.com/offering/v2018/ubau';
const QS = 'lang=en_US&market=ZZ&client_id=2&channel_id=1&includeParticipants=true';
const SITE_EVENT_URL = 'https://www.unibet.com.au/betting/sports/event';
const SAMPLE_SIZE = 25;
const DELAY_MS = 300;

export const SPORTS: string[] = [
  'american_football',
  'australian_rules',
  'baseball',
  'basketball',
  'bowling',
  'boxing',
  'cricket',
  'curling',
  'darts',
  'esports',
  'floorball',
  'football',
  'gaelic_sports',
  'handball',
  'ice_hockey',
  'rugby_league',
  'rugby_union',
  'snooker',
  'softball',
  'surfing',
  'table_tennis',
  'ufc_mma',
  'volleyball',
  'water_polo',
];

type Shape = '2way' | '3way';

interface Obs {
  key: string;
  criterionId: number;
  label: string;
  lifetime: string;
  shape: Shape;
  main: boolean;
  overround: number;
  odds: string;
}

export interface Stat {
  key: string;
  criterionId: number;
  label: string;
  lifetime: string;
  shape: Shape;
  events: Set<number>;
  offers: number;
  main: number;
  overrounds: number[];
  exampleEventId: number;
  exampleOdds: string;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ---------- fetching ----------

async function getJson(url: string, tries = 3): Promise<any | null> {
  for (let i = 1; i <= tries; i++) {
    try {
      const res = await fetch(url);
      const text = await res.text();
      if (res.ok && text) return JSON.parse(text);
      console.warn(`  ${res.status} len=${text.length} ${url}`);
    } catch (e) {
      console.warn(`  ${(e as Error).message} ${url}`);
    }
    await sleep(1000 * i);
  }
  return null;
}

// Round-robin across leagues (groupId) so the sample isn't 25 games of one league,
// whose markets might differ from the rest of the sport.
function sampleEvents(list: any): number[] {
  const byGroup = new Map<number, number[]>();
  for (const x of list.events ?? []) {
    if (x.event?.state === 'STARTED') continue; // pre-match only
    const g = x.event.groupId ?? 0;
    if (!byGroup.has(g)) byGroup.set(g, []);
    byGroup.get(g)!.push(x.event.id);
  }
  const queues = [...byGroup.values()];
  const out: number[] = [];
  while (out.length < SAMPLE_SIZE && queues.some((q) => q.length)) {
    for (const q of queues) {
      const id = q.shift();
      if (id !== undefined && out.length < SAMPLE_SIZE) out.push(id);
    }
  }
  return out;
}

// ---------- analysis (pure functions, no network) ----------

/** Every candidate head-to-head result offer in one event's response. */
export function observe(betOffers: any[]): Obs[] {
  const out: Obs[] = [];
  for (const bo of betOffers ?? []) {
    if (bo.betOfferType?.id !== 2) continue; // "Match"; the localised name varies, the id doesn't
    if (!bo.tags?.includes('OFFERED_PREMATCH')) continue;
    const outcomes: any[] = bo.outcomes ?? [];
    if (!outcomes.length || !outcomes.every((o) => o.status === 'OPEN' && o.odds > 0)) continue;

    const types = outcomes.map((o) => o.type).sort().join(',');
    const shape: Shape | null =
      types === 'OT_ONE,OT_TWO' ? '2way' : types === 'OT_CROSS,OT_ONE,OT_TWO' ? '3way' : null;
    if (!shape) continue;

    const c = bo.criterion;
    const label: string = c.englishLabel ?? c.label ?? '';
    const lifetime: string = c.lifetime ?? '-';
    const ordered = ['OT_ONE', 'OT_CROSS', 'OT_TWO']
      .map((t) => outcomes.find((o) => o.type === t))
      .filter(Boolean);

    out.push({
      // digits -> N so "First to 10 Points" and "First to 20 Points" collapse into one key
      key: `${c.id} | ${label.replace(/\d+/g, 'N')} | ${lifetime} | ${shape}`,
      criterionId: c.id,
      label,
      lifetime,
      shape,
      main: !!bo.tags?.includes('MAIN'),
      overround: outcomes.reduce((s, o) => s + 1000 / o.odds, 0), // Kambi odds are in thousandths
      odds: ordered.map((o: any) => (o.odds / 1000).toFixed(2)).join(' / '),
    });
  }
  return out;
}

export function aggregate(perEvent: Map<number, Obs[]>): Stat[] {
  const stats = new Map<string, Stat>();
  for (const [eventId, observations] of perEvent) {
    for (const o of observations) {
      let s = stats.get(o.key);
      if (!s) {
        s = {
          key: o.key,
          criterionId: o.criterionId,
          label: o.label,
          lifetime: o.lifetime,
          shape: o.shape,
          events: new Set(),
          offers: 0,
          main: 0,
          overrounds: [],
          exampleEventId: eventId,
          exampleOdds: o.odds,
        };
        stats.set(o.key, s);
      }
      s.events.add(eventId);
      s.offers++;
      if (o.main) s.main++;
      s.overrounds.push(o.overround);
    }
  }
  return [...stats.values()].sort((a, b) => b.events.size - a.events.size);
}

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

/**
 * Greedy set cover. Some sports split the headline market across several
 * criteria (e.g. NFL: 1001159990 for some events, 1004709447 for others),
 * so pick criteria until nearly every sampled event is covered.
 */
export function choose(stats: Stat[], eventIds: number[]) {
  // Result markets appear once per event; parametrised ones ("First to N Points") appear many times.
  const once = stats.filter((s) => s.offers / s.events.size <= 1.2);
  // Prefer offers the book itself tags MAIN; fall back to everything if the sport has no such tags.
  const tagged = once.filter((s) => s.main / s.offers >= 0.8);
  const pool = (tagged.length ? tagged : once).sort(
    (a, b) => b.main / b.offers - a.main / a.offers || b.events.size - a.events.size,
  );

  const minGain = Math.max(1, Math.round(eventIds.length * 0.08));
  const covered = new Set<number>();
  const chosen: Stat[] = [];
  for (;;) {
    let best: Stat | null = null;
    let bestGain = 0;
    for (const s of pool) {
      if (chosen.includes(s)) continue;
      const gain = [...s.events].filter((e) => !covered.has(e)).length;
      if (gain > bestGain) {
        best = s;
        bestGain = gain;
      }
    }
    if (!best || bestGain < minGain) break;
    chosen.push(best);
    best.events.forEach((e) => covered.add(e));
  }
  return {
    chosen,
    uncovered: eventIds.filter((e) => !covered.has(e)),
    usedMainTag: tagged.length > 0,
  };
}

// ---------- driver ----------

async function surveySport(sport: string) {
  console.log(`\n=== ${sport} ===`);
  const list = await getJson(`${BASE}/listView/${sport}.json?${QS}`);
  const ids = list ? sampleEvents(list) : [];
  if (!ids.length) {
    console.warn('  no events, skipping');
    return null;
  }

  const perEvent = new Map<number, Obs[]>();
  for (const id of ids) {
    await sleep(DELAY_MS);
    const res = await getJson(`${BASE}/betoffer/event/${id}.json?${QS}`);
    if (res) perEvent.set(id, observe(res.betOffers));
  }
  const sampled = [...perEvent.keys()];
  const stats = aggregate(perEvent);
  const { chosen, uncovered, usedMainTag } = choose(stats, sampled);

  console.table(
    stats.slice(0, 8).map((s) => ({
      id: s.criterionId,
      label: s.label.slice(0, 48),
      lifetime: s.lifetime,
      shape: s.shape,
      events: `${s.events.size}/${sampled.length}`,
      main: `${s.main}/${s.offers}`,
      perEvent: (s.offers / s.events.size).toFixed(1),
      overround: median(s.overrounds).toFixed(3),
    })),
  );

  const covered = sampled.length - uncovered.length;
  const confidence = covered / sampled.length >= 0.9 && usedMainTag ? 'high' : 'review';
  console.log(`  -> chose ${chosen.length} criterion(s), covering ${covered}/${sampled.length} events [${confidence}]`);
  for (const s of chosen) {
    console.log(`     ${s.criterionId} "${s.label}" ${s.lifetime} ${s.shape}  e.g. ${s.exampleOdds}  ${SITE_EVENT_URL}/${s.exampleEventId}`);
  }
  if (uncovered.length) console.log(`  uncovered events (inspect by hand): ${uncovered.join(', ')}`);

  return {
    sport,
    sampled: sampled.length,
    confidence,
    markets: chosen.map((s) => ({
      criterionId: s.criterionId,
      label: s.label,
      lifetime: s.lifetime,
      shape: s.shape,
      eventsCovered: s.events.size,
      exampleEventId: s.exampleEventId,
      exampleOdds: s.exampleOdds,
    })),
    uncovered,
  };
}

async function main() {
  const wanted = process.argv.slice(2);
  const sports = wanted.length ? wanted : SPORTS;
  const results = [];
  for (const sport of sports) {
    const r = await surveySport(sport);
    if (r) results.push(r);
  }

  writeFileSync('kambi-market-survey.json', JSON.stringify(results, null, 2));

  console.log('\n\n// ---- paste into config after reviewing ----');
  console.log('export const MATCH_MARKETS: Record<string, { criterionId: number; shape: "2way" | "3way"; lifetime: string }[]> = {');
  for (const r of results) {
    const flag = r.confidence === 'high' ? '' : '  // REVIEW';
    console.log(`  ${r.sport}: [${flag}`);
    for (const m of r.markets) {
      console.log(`    { criterionId: ${m.criterionId}, shape: '${m.shape}', lifetime: '${m.lifetime}' }, // ${m.label}`);
    }
    console.log('  ],');
  }
  console.log('};');
  console.log('\nFull details written to market-survey.json');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
