import { Inject, Injectable, Logger } from "@nestjs/common";
import { BOOKMAKER_ADAPTERS, BookmakerAdapter, NormalizedEvent, Outcome } from "./types.js";
import { MatchingService } from "./matching.service.js";
import { ArbDetectorService } from "../arbitrage/arb-detector.service.js";
import { BookmakerEventRepository } from "../database/repositories/bookmaker-event.repository.js";
import { DataSource, Repository } from "typeorm";
import { Bookmaker } from "../database/entities/bookmaker.entity.js";
import { Market, MarketType } from "../database/entities/market.entity.js";
import { CurrentOdds } from "../database/entities/current-odds.entity.js";
import { OddsHistory } from "../database/entities/odds-history.entity.js";
import { InjectRepository } from "@nestjs/typeorm";

const OUTCOMES: Outcome[] = ['home', 'draw', 'away'];

@Injectable()
export class ScraperService {
  private readonly log = new Logger(ScraperService.name);

  constructor(
    private readonly matchingService: MatchingService,
    private readonly arbDetectorService: ArbDetectorService,
    @Inject(BOOKMAKER_ADAPTERS) readonly adapters: BookmakerAdapter[],
    private readonly events: BookmakerEventRepository,
    @InjectRepository(Bookmaker) private readonly bookmakerRepository: Repository<Bookmaker>,
    private readonly dataSource: DataSource,
  ) {}

  findAdapterByName(name: string): BookmakerAdapter {
    const a = this.adapters.find((x) => x.name === name);
    if (!a) throw new Error(`Unknown bookmaker: ${name}`);
    return a;
  }

  async run(adapter: BookmakerAdapter): Promise<void> {
    const started = Date.now();
    const bookmaker = await this.bookmakerRepository.findOneByOrFail({ name: adapter.name });
    const events = await adapter.fetch();

    const marketIds = new Set<string>();
    let unmatched = 0, failed = 0;

    for (const e of events) {
      try {
        const listing = await this.events.upsertListing(bookmaker.id, e);
        this.log.debug(`${listing.eventId ? `Event ${e.url} already exists, skipping event matching process` : `No match found for event ${e.url}`}`);
        const eventId = listing.eventId ?? await this.matchingService.resolveEvent(bookmaker.id, e);
        if (!eventId) { unmatched++; continue; }
        marketIds.add(await this.writeOdds(eventId, bookmaker.id, e));
      } catch (err) {
        failed++;
        this.log.warn(`${adapter.name}: ${e.externalId} failed: ${(err as Error).message}`);
      }
    }

    await this.arbDetectorService.scanForArbitrage([...marketIds]);

    this.log.log(
      `${adapter.name}: ${events.length} fetched, ${unmatched} unmatched, ${failed} failed, ` +
      `${marketIds.size} markets updated in ${Date.now() - started}ms`
    );
  }

  async writeOdds(eventId: string, bookmakerId: string, event: NormalizedEvent): Promise<string> {
    const type: MarketType = event.prices.draw !== undefined ? '1x2' : 'h2h';
    return this.dataSource.transaction(async (manager) => {
      // 1. find or create the market for (event, type)
      const markets = manager.getRepository(Market);
      let market = await markets.findOneBy({ eventId, type });
      if (!market) {
        await markets.upsert({ eventId, type }, ['eventId', 'type']);
        market = await markets.findOneByOrFail({ eventId, type });
      }
      const marketId = market.id;

      // 2. one row in current_odds for each outcome for this event
      const now = new Date();
      const rows = OUTCOMES.flatMap((outcome) => {
        const price = event.prices[outcome];
        return price === undefined ? [] : [{ marketId, bookmakerId, outcome, price, fetchedAt: now }];
      });
      if (rows.length === 0) return marketId;

      // 3. what we stored last time, so we can tell what changed
      const oddsRepo = manager.getRepository(CurrentOdds);
      const previous = await oddsRepo.findBy({ marketId, bookmakerId });
      const oldPrice = new Map(previous.map((o) => [o.outcome, o.price] as const));

      // 4. always refresh current_odds, so fetchedAt stays fresh even when the price hasn't moved
      await oddsRepo.upsert(rows, ['marketId', 'bookmakerId', 'outcome']);

      // 5. history: only new or changed prices to avoid bloating database
      const changed = rows.filter((r) => oldPrice.get(r.outcome) !== r.price);
      if (changed.length > 0) await manager.getRepository(OddsHistory).insert(changed);

      return marketId;
    });
  }
}
