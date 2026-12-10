import { Inject, Injectable, Logger } from "@nestjs/common";
import { BOOKMAKER_ADAPTERS, BookmakerAdapter, NormalizedEvent } from "./types.js";
import { MatchingService } from "./matching.service.js";
import { ArbDetectorService } from "../arbitrage/arb-detector.service.js";
import { BookmakerEventRepository } from "../database/repositories/bookmaker-event.repository.js";
import { DataSource } from "typeorm/browser";

@Injectable()
export class ScraperService {
  private readonly log = new Logger(ScraperService.name);

  constructor(
    private readonly matchingService: MatchingService,
    private readonly arbDetectorService: ArbDetectorService,
    @Inject(BOOKMAKER_ADAPTERS) readonly adapters: BookmakerAdapter[],
    private readonly events: BookmakerEventRepository,
    private readonly dataSource: DataSource,
  ) {}

  findAdapterByName(name: string): BookmakerAdapter {
    const a = this.adapters.find((x) => x.name === name);
    if (!a) throw new Error(`Unknown bookmaker: ${name}`);
    return a;
  }

  async run(adapter: BookmakerAdapter): Promise<void> {
    const started = Date.now();
    const events = await adapter.fetch();

    const marketIds = new Set<string>();
    let unmatched = 0;

    for (const e of events) {
      try {
        await this.events.upsertListing(adapter.name, e);
        const eventId = await this.matchingService.resolve(adapter.name, e);
        if (!eventId) { unmatched++; continue; }
        marketIds.add(await this.writeH2h(eventId, adapter.name, e));
      } catch (err) {
        
      }
    }

    await this.arbDetectorService.scanForArbitrage([...marketIds]);

    this.log.log(
      `${adapter.name}: ${events.length} fetched, ${unmatched} unmatched, ` +
      `${marketIds.size} markets updated in ${Date.now() - started}ms`,
    );
  }

  async writeH2h(eventId: string, bookmakerId: string, event: NormalizedEvent): Promise<string> {
    // return this.dataSource.transaction(async (manager) => {
    //   // find or create the (eventId, 'h2h') market via manager.getRepository(Market)
    //   // per outcome: upsert current_odds; insert odds_history only if the price changed
    //   // return market.id
    // });
    return 'abc';
  }
}
