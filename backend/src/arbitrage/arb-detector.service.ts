import { Injectable } from "@nestjs/common";
import { Outcome } from "../scraping/types.js";
import { MarketType } from "../database/entities/market.entity.js";

const STAKE_TOTAL = 200;
const MAX_ODDS_AGE_SECONDS = 600;  // ignore prices older than this
const CLOSE_AFTER_SECONDS = 900;   // an open arb not re-confirmed for this long gets closed

const REQUIRED: Record<MarketType, Outcome[]> = {
  'h2h': ['home', 'away'],
  '1x2': ['home', 'draw', 'away'],
};

export interface ArbLeg {
  outcome: Outcome;
  bookmakerId: string;
  bookmaker: string;
  price: number;
  stake: number;
  url: string | null;
  fetchedAt: string;
}

@Injectable()
export class ArbDetectorService {
  constructor() {}

  async scanForArbitrage(ids: Array<string>) {
    // scan database for arbitrage, only checking against events just touched
  }
}