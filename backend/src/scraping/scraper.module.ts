import { Module } from "@nestjs/common";
import { ScraperService } from "./scraper.service.js";
import { HttpClient } from "./http.client.js";
import { ArbitrageModule } from "../arbitrage/arbitrage.module.js";
import { BOOKMAKER_ADAPTERS, BookmakerAdapter } from "./types.js";
import { MatchingService } from "./matching.service.js";
import { KambiAdapter } from "./adapters/kambi-adapter.js";
import { DatabaseModule } from "../database/database.module.js";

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
          intervalMs: 5 * 60_000,
          apiBase: 'https://eu-offering-api.kambicdn.com/offering/v2018/ubca',
          linkBase: 'https://www.unibet.com/betting/sports/event',
          sports: [
            'american_football',
            // 'australian_rules',
            // 'baseball',
            // 'basketball', // some basketball has no match result (NCAAW)
            // 'bowling',
            // 'boxing',
            // 'cricket',
            // 'curling',
            // // 'cycling', select the singular winner
            // 'darts',
            // 'esports',
            // 'floorball',
            // 'football',
            // // 'formula_1', select the singular winner
            // 'gaelic_sports',
            // // 'golf', select the singular winner
            // 'handball',
            // 'ice_hockey',
            // // 'lacrosse', select winner of the league
            // // 'motorsports', select the singular winner
            // // 'netball', pretty much no markets
            // 'rugby_league',
            // 'rugby_union',
            // 'snooker',
            // 'softball',
            // 'surfing',
            // 'table_tennis',
            // // 'trotting', pretty much no markets
            // 'ufc_mma',
            // 'volleyball',
            // 'water_polo'
          ],
        }),
        new KambiAdapter(http, {
          name: 'Unibet AU',
          intervalMs: 5 * 60_000,
          apiBase: 'https://oc-offering-api.kambicdn.com/offering/v2018/ubau',
          linkBase: 'https://www.unibet.com.au/betting/sports/event',
          sports: [
            'american_football',
            // 'australian_rules',
            // 'baseball',
            // 'basketball', // some basketball has no match result (NCAAW)
            // 'bowling',
            // 'boxing',
            // 'cricket',
            // 'curling',
            // // 'cycling', select the singular winner
            // 'darts',
            // 'esports',
            // 'floorball',
            // 'football',
            // // 'formula_1', select the singular winner
            // 'gaelic_sports',
            // // 'golf', select the singular winner
            // 'handball',
            // 'ice_hockey',
            // // 'lacrosse', select winner of the league
            // // 'motorsports', select the singular winner
            // // 'netball', pretty much no markets
            // 'rugby_league',
            // 'rugby_union',
            // 'snooker',
            // 'softball',
            // 'surfing',
            // 'table_tennis',
            // // 'trotting', pretty much no markets
            // 'ufc_mma',
            // 'volleyball',
            // 'water_polo'
          ],
        }),
        new KambiAdapter(http, {
          name: 'TABtouch',
          intervalMs: 5 * 60_000,
          apiBase: 'https://oc-offering-api.kambicdn.com/offering/v2018/rwwawa',
          linkBase: 'https://www.tabtouch.mobi/tabtouch-sports/event',
          sports: [
            'american_football',
            // 'australian_rules',
            // 'baseball',
            // 'basketball', // some basketball has no match result (NCAAW)
            // 'bowling',
            // 'boxing',
            // 'cricket',
            // 'curling',
            // // 'cycling', select the singular winner
            // 'darts',
            // 'esports',
            // 'floorball',
            // 'football',
            // // 'formula_1', select the singular winner
            // 'gaelic_sports',
            // // 'golf', select the singular winner
            // 'handball',
            // 'ice_hockey',
            // // 'lacrosse', select winner of the league
            // // 'motorsports', select the singular winner
            // // 'netball', pretty much no markets
            // 'rugby_league',
            // 'rugby_union',
            // 'snooker',
            // 'softball',
            // 'surfing',
            // 'table_tennis',
            // // 'trotting', pretty much no markets
            // 'ufc_mma',
            // 'volleyball',
            // 'water_polo'
          ],
        }),
      ],
    },
  ],
  exports: [ScraperService],
})
export class ScraperModule {}
