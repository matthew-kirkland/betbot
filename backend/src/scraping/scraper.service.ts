import { Inject, Injectable, Logger } from "@nestjs/common";

@Injectable()
export class ScraperService {
  // private readonly log = new Logger(ScrapeService.name);

  // constructor(
  //   @Inject(BOOKMAKER_ADAPTERS) readonly adapters: BookmakerAdapter[],
  //   private readonly events: EventsRepository,
  //   private readonly odds: OddsRepository,
  //   private readonly matcher: MatcherService,
  //   private readonly arbs: ArbDetectorService,
  // ) {}

  // byName(name: string): BookmakerAdapter {
  //   const a = this.adapters.find((x) => x.name === name);
  //   if (!a) throw new Error(`Unknown bookmaker: ${name}`);
  //   return a;
  // }

  // async run(adapter: BookmakerAdapter): Promise<void> {
  //   const started = Date.now();
  //   const events = await adapter.fetch();

  //   const marketIds = new Set<string>();
  //   let unmatched = 0;

  //   for (const e of events) {
  //     try {
  //       await this.events.upsertBookmakerEvent(adapter.name, e);
  //       const eventId = await this.matcher.resolve(adapter.name, e);
  //       if (!eventId) { unmatched++; continue; }
  //       marketIds.add(await this.odds.writeH2h(eventId, adapter.name, e));
  //     } catch (err) {
  //       this.log.warn(`${adapter.name}: ${e.externalId} failed: ${(err as Error).message}`);
  //     }
  //   }

  //   await this.arbs.check([...marketIds]);

  //   this.log.log(
  //     `${adapter.name}: ${events.length} fetched, ${unmatched} unmatched, ` +
  //     `${marketIds.size} markets updated in ${Date.now() - started}ms`,
  //   );
  // }
}
