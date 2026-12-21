import { Module } from "@nestjs/common";
import { ScraperService } from "./scraper.service.js";
import { HttpClient } from "./http.client.js";
import { ArbitrageModule } from "../arbitrage/arbitrage.module.js";
import { BOOKMAKER_ADAPTERS, BookmakerAdapter } from "./types.js";
import { MatchingService } from "./matching.service.js";
import { KambiAdapter } from "./adapters/kambi/kambi-adapter.js";
import { DatabaseModule } from "../database/database.module.js";
import { TABTOUCH_SPORTS, UNIBET_AU_SPORTS, UNIBET_EU_SPORTS } from "./adapters/sports.config.js";

@Module({
  imports: [ArbitrageModule, DatabaseModule],
  providers: [
    HttpClient,
    MatchingService,
    ScraperService,
    {
      provide: BOOKMAKER_ADAPTERS,
      inject: [HttpClient],
      useFactory: (http: HttpClient): BookmakerAdapter[] => [
        new KambiAdapter(http, {
          name: 'Unibet EU',
          intervalMs: 20 * 60_000,
          apiBase: 'https://eu-offering-api.kambicdn.com/offering/v2018/ubca',
          linkBase: 'https://www.unibet.com/betting/sports/event',
          sports: UNIBET_EU_SPORTS,
        }),
        new KambiAdapter(http, {
          name: 'Unibet AU',
          intervalMs: 20 * 60_000,
          apiBase: 'https://ap.offering-api.kambicdn.com/offering/v2018/ubau',
          linkBase: 'https://www.unibet.com.au/betting/sports/event',
          sports: UNIBET_AU_SPORTS,
        }),
        new KambiAdapter(http, {
          name: 'TABtouch',
          intervalMs: 20 * 60_000,
          apiBase: 'https://oc-offering-api.kambicdn.com/offering/v2018/rwwawa',
          linkBase: 'https://www.tabtouch.mobi/tabtouch-sports/event',
          sports: TABTOUCH_SPORTS,
        }),
      ],
    },
  ],
  exports: [ScraperService],
})
export class ScraperModule {}
