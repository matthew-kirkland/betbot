import { Module } from "@nestjs/common";
import { ScraperService } from "./scraper.service.js";
import { HttpClient } from "./http.client.js";
import { ArbitrageModule } from "../arbitrage/arbitrage.module.js";
import { BOOKMAKER_ADAPTERS, BookmakerAdapter } from "./types.js";
import { MatchingService } from "./matching.service.js";

@Module({
  imports: [ArbitrageModule],
  providers: [
    HttpClient,
    MatchingService,
    ScraperService,
    {
      provide: BOOKMAKER_ADAPTERS,
      inject: [HttpClient],
      useFactory: (http: HttpClient): BookmakerAdapter[] => [
        // new KambiAdapter(http, {
        //   name: 'Unibet EU',
        //   intervalMs: 5 * 60_000,
        //   offeringBase: 'https://eu-offering-api.kambicdn.com/offering/v2018/ubca',
        //   linkBase: 'https://www.unibet.com/betting/sports/event',
        //   sports: ['football', 'basketball', 'ice_hockey' /* ... */],
        // }),
        // new KambiAdapter(http, {
        //   name: 'Unibet AU',
        //   intervalMs: 5 * 60_000,
        //   offeringBase: '...',                  // fill in
        //   linkBase: '...',
        //   sports: ['football', 'basketball' /* ... */],
        // }),
        // new TabAdapter(http),
      ],
    },
  ],
  exports: [ScraperService],
})
export class ScrapingModule {}
