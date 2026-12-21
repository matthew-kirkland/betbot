import { Logger } from "@nestjs/common";
import { BookmakerAdapter, NormalizedEvent, Outcome } from "../../types.js";
import { HttpClient } from "../../http.client.js";
import { MATCH_MARKETS, MatchMarket } from "./kambi-match-markets.js";

type SelectedOffer =
  | { offer: KambiBetOffer; market: MatchMarket }
  | { offer: null; reason: 'no-config' | 'no-match-market' | 'ambiguous' | 'bad-shape' };

const OUTCOME_BY_TYPE: Partial<Record<string, Outcome>> = {
  OT_ONE: 'home',
  OT_CROSS: 'draw',
  OT_TWO: 'away',
};

export interface KambiConfig {
  name: string;
  intervalMs: number;
  apiBase: string;
  linkBase: string;
  sports: string[];
}

interface KambiSportsList {
  events: KambiEvent[];
}

interface KambiEvent {
  event: {
    id: number;
    name: string;
    homeName: string;
    awayName: string;
    start: Date;
    group: string;
    state: string;
    betOffers: KambiBetOffer[];
  }
}

interface KambiBetOffersList {
  betOffers: KambiBetOffer[];
}

interface KambiBetOffer {
  id: number;
  betOfferType: {
    id: number;
    name: string;
    englishName: string;
  };
  criterion: {
    id: number;
    label: string;
    englishLabel: string;
    lifetime?: string;
  };
  eventId: number;
  outcomes: KambiBetOfferOutcome[];
  tags?: string[];
}

interface KambiBetOfferOutcome {
  id: number;
  label: string;
  englishLabel: string;
  odds: number;
  participant: string;
  type: string;
  betOfferId: number;
  changedDate: string;
  status: string;
}

export class KambiAdapter implements BookmakerAdapter {
  private readonly log = new Logger(KambiAdapter.name);
  readonly name: string;
  readonly intervalMs: number;

  constructor(
    private readonly http: HttpClient,
    private readonly config: KambiConfig
  ) {
    this.name = config.name;
    this.intervalMs = config.intervalMs;
  }

  async fetch(): Promise<NormalizedEvent[]> {
    const out: NormalizedEvent[] = [];
    const skips = new Map<string, number>();
    for (const sport of this.config.sports) {
      try {
        this.log.log(`${this.name} finding events for ${sport}`);
        const listing = await this.http.get<KambiSportsList>(
          `${this.config.apiBase}/listView/${sport}.json?lang=en_US&market=ZZ&client_id=2&channel_id=1`
        );
        for (const event of listing!.events) {
          if (event.event.state === 'STARTED') continue;
  
          try {
            const offersList = await this.http.get<KambiBetOffersList>(
              `${this.config.apiBase}/betoffer/event/${event.event.id}.json?lang=en_US&market=ZZ&client_id=2&channel_id=1&includeParticipants=true`
            );
            const offer = this.parseEventOffers(offersList!, event, sport, skips);
            if (offer) {
              out.push(offer);
              this.log.debug(`Pushed odds for event ${event.event.id} in ${sport}`);
            }
          } catch (e) {
            this.log.warn(`${this.name}: event ${event.event.id} failed: ${(e as Error).message}`);
          }
        }
        this.log.debug(`A total of ${out.length} events so far`);
      } catch (e) {
        this.log.warn(`${this.config.name}: ${sport} failed: ${(e as Error).message}`);
      }
    }
    if (skips.size) {
      this.log.log(`${this.name} skipped: ${[...skips].map(([k, n]) => `${k}=${n}`).join(', ')}`);
    }
    this.log.log(`${out.length} total events found for ${this.name}`);
    return out;
  }

  parseEventOffers(
    offersList: KambiBetOffersList,
    event: KambiEvent,
    sport: string,
    skips: Map<string, number>,
  ): NormalizedEvent | null {
    const selected = this.pickMatchOffer(sport, offersList.betOffers);
    if ('reason' in selected) {
      const key = `${sport}:${selected.reason}`;
      skips.set(key, (skips.get(key) ?? 0) + 1);
      this.log.debug(`${this.name}: skipping event ${event.event.id} (${selected.reason})`);
      return null;
    }
    const { offer } = selected;

    const prices: NormalizedEvent['prices'] = {};
    for (const outcome of offer.outcomes) {
      const key = OUTCOME_BY_TYPE[outcome.type];
      if (!key || outcome.status !== 'OPEN' || !outcome.odds) {
        this.log.verbose(`No price for ${outcome.type} on ${event.event.id} for ${this.name}`);
        continue;
      }
      prices[key] = outcome.odds / 1000;
    }

    return {
      externalId: event.event.id,
      sport,
      rawCompetition: event.event.group,
      rawHomeName: event.event.homeName,
      rawAwayName: event.event.awayName,
      startTime: new Date(event.event.start),
      url: `${this.config.linkBase}/${event.event.id}`,
      prices,
    };
  }

  pickMatchOffer(sport: string, betOffers: KambiBetOffer[]): SelectedOffer {
    const markets = MATCH_MARKETS[sport];
    if (!markets) return { offer: null, reason: 'no-config' };
    const byId = new Map(markets.map((m) => [m.criterionId, m]));

    const hits = betOffers.filter(
      (bo) =>
        bo.betOfferType.id === 2 &&
        byId.has(bo.criterion.id) &&
        bo.tags?.includes('OFFERED_PREMATCH') &&
        bo.outcomes.every((o: any) => o.status === 'OPEN'),
    );
    if (hits.length === 0) return { offer: null, reason: 'no-match-market' };
    if (hits.length > 1) return { offer: null, reason: 'ambiguous' };

    const offer = hits[0];
    const market = byId.get(offer.criterion.id)!;
    const types = offer.outcomes.map((o: any) => o.type).sort().join(',');
    const expected = market.shape === '3way' ? 'OT_CROSS,OT_ONE,OT_TWO' : 'OT_ONE,OT_TWO';
    if (types !== expected) return { offer: null, reason: 'bad-shape' };
    return { offer, market };
  }
}
