import { Injectable, Logger } from "@nestjs/common";
import { Outcome } from "../scraping/types.js";
import { Market, MarketType } from "../database/entities/market.entity.js";
import { ArbitrageCalculator } from "./arb-calculator.js";
import { InjectRepository } from "@nestjs/typeorm";
import { ArbLeg, ArbOpportunity } from "../database/entities/arb-opportunity.entity.js";
import { BookmakerEvent } from "../database/entities/bookmaker-event.entity.js";
import { DataSource, In, IsNull, QueryFailedError, Repository } from "typeorm";

const STAKE_TOTAL = 200;
const MAX_ODDS_AGE_SECONDS = 6000;  // ignore prices older than this
const CLOSE_AFTER_SECONDS = 9000;   // an open arb not re-confirmed for this long gets closed

const REQUIRED: Record<MarketType, Outcome[]> = {
  'h2h': ['home', 'away'],
  '1x2': ['home', 'draw', 'away'],
};

interface BestPrice {
  outcome: Outcome;
  price: number;
  bookmakerId: string;
  bookmaker: string;
  fetchedAt: Date;
}

const isUniqueViolation = (e: unknown) =>
  e instanceof QueryFailedError && (e.driverError as { code?: string })?.code === '23505';


@Injectable()
export class ArbDetectorService {
  private readonly log = new Logger(ArbDetectorService.name);

  constructor(
    private readonly calc: ArbitrageCalculator,
    private readonly dataSource: DataSource,
    @InjectRepository(Market) private readonly markets: Repository<Market>,
    @InjectRepository(ArbOpportunity) private readonly arbs: Repository<ArbOpportunity>,
    @InjectRepository(BookmakerEvent) private readonly listings: Repository<BookmakerEvent>,
  ) {}

  async scanForArbitrage(marketIds: string[]): Promise<void> {
    if (marketIds.length === 0) return;

    for (const market of await this.markets.findBy({ id: In(marketIds) })) {
      try {
        await this.scanMarket(market);
      } catch (err) {
        this.log.warn(`market ${market.id}: ${(err as Error).message}`);
      }
    }
    await this.closeStale();
  }

  private async scanMarket(market: Market) {
    const found = await this.findArb(market);
    const open = await this.arbs.findOneBy({ marketId: market.id, endedAt: IsNull() });

    if (!found) {                                   // no arb now
      if (open) await this.arbs.update(open.id, { endedAt: new Date() });
      return;
    }
    if (open) {                                     // still there: refresh, no new alert
      await this.arbs.update(open.id, { legs: found.legs, profitPct: found.profitPct, lastSeen: new Date() });
      return;
    }
    try {                                           // brand new arb
      const row = await this.arbs.save(this.arbs.create({ marketId: market.id, ...found }));
      await this.dataSource.query('SELECT pg_notify($1, $2)', ['arb_found', row.id]);
    } catch (err) {
      if (!isUniqueViolation(err)) throw err;       // another scan opened it a moment ago
    }
  }

  private async findArb(market: Market): Promise<{ legs: ArbLeg[]; profitPct: number } | null> {
    const need = REQUIRED[market.type];
    const best = await this.bestPrices(market.id);
    if (!need.every((o) => best[o])) return null;                   // a side has no fresh price
    const picks = need.map((o) => best[o]!);
    if (new Set(picks.map((p) => p.bookmakerId)).size < 2) return null; // one bookmaker alone is likely a parse error

    const [a, b, c] = picks.map((p) => p.price);
    const three = c !== undefined;

    // your calculator does the maths
    if (!(three ? this.calc.hasArb_3bet(a, b, c) : this.calc.hasArb_2bet(a, b))) return null;
    const profit = three ? this.calc.expectedProfit_3bet(a, b, c) : this.calc.expectedProfit_2bet(a, b);
    const split = three
      ? this.calc.splitMoney_3bet(STAKE_TOTAL, a, b, c)
      : this.calc.splitMoney_2bet(STAKE_TOTAL, a, b);
    if (!split) return null;                  // margin too thin to stake "naturally": treat as not actionable
    const stakes = Object.values(split);      // [money1, money2, (money3)], in the same order as `need`

    const legs: ArbLeg[] = [];
    for (const [i, p] of picks.entries()) {
      const listing = await this.listings.findOneBy({ eventId: market.eventId, bookmakerId: p.bookmakerId });
      legs.push({
        outcome: need[i],
        bookmakerId: p.bookmakerId,
        bookmaker: p.bookmaker,
        price: p.price,
        stake: stakes[i],
        url: listing?.url ?? null,            // the one place the listing's url is looked up
        fetchedAt: p.fetchedAt.toISOString(),
      });
    }
    return { legs, profitPct: (profit / (1 - profit)) * 100 };
  }

  /** Highest price per outcome among prices fresher than MAX_ODDS_AGE_SECONDS. */
  private async bestPrices(marketId: string) {
    const rows: Array<Omit<BestPrice, 'price'> & { price: string }> = await this.dataSource.query(
      `SELECT DISTINCT ON (co.outcome)
              co.outcome, co.price, co.bookmaker_id AS "bookmakerId",
              b.name AS bookmaker, co.fetched_at AS "fetchedAt"
      FROM current_odds co
      JOIN bookmakers b ON b.id = co.bookmaker_id
      WHERE co.market_id = $1
        AND co.fetched_at > now() - $2::int * interval '1 second'
      ORDER BY co.outcome, co.price DESC, co.fetched_at DESC`,
      [marketId, MAX_ODDS_AGE_SECONDS],
    );

    const best: Partial<Record<Outcome, BestPrice>> = {};
    for (const r of rows) best[r.outcome] = { ...r, price: Number(r.price) };
    return best;
  }

  /** Arbs on markets that stopped being scraped never get re-scanned, so close them by age. */
  private closeStale() {
    return this.dataSource.query(
      `UPDATE arb_opportunities SET ended_at = now()
       WHERE ended_at IS NULL AND last_seen < now() - $1::int * interval '1 second'`,
      [CLOSE_AFTER_SECONDS],
    );
  }
}
