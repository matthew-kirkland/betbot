import { Logger } from "@nestjs/common";
import { BookmakerAdapter, NormalizedEvent, Outcome } from "../types.js";
import { HttpClient } from "../http.client.js";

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
  eventId: number;
  outcomes: KambiBetOfferOutcome[];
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
            const offer = this.parseEventOffers(offersList!, event, sport);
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
    this.log.log(`${out.length} total events found for ${this.name}`);
    return out;
  }

  parseEventOffers(offersList: KambiBetOffersList, event: KambiEvent, sport: string): NormalizedEvent | null {
    const offer = offersList.betOffers.find(o => o.betOfferType.englishName === 'Match');
    if (!offer) {
      this.log.debug(`No h2h or 1x2 offer found for event ${event.event.id} for ${this.name}`);
      return null;
    }

    const prices: NormalizedEvent['prices'] = {};
    for (const outcome of offer.outcomes) {
      const key = OUTCOME_BY_TYPE[outcome.type];
      if (!key || outcome.status !== 'OPEN' || !outcome.odds) {
        this.log.verbose(`No price found for ${outcome} outcome on ${event.event.id} for ${this.name}`);
        continue;
      }
      prices[key] = outcome.odds / 1000;
    }

    return {
      externalId: offer.eventId,
      sport: sport,
      rawCompetition: event.event.group,
      rawHomeName: event.event.homeName,
      rawAwayName: event.event.awayName,
      startTime: new Date(event.event.start),
      url: `${this.config.linkBase}/${event.event.id}`,
      prices: prices,
    }
  }
}
