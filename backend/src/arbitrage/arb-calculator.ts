import { Injectable } from "@nestjs/common";

interface twoWayMoneySplit {
  money1: number,
  money2: number,
};

interface threeWayMoneySplit {
  money1: number,
  money2: number,
  money3: number,
};

export interface StakePlan { stakes: number[]; outlay: number; profit: number; roi: number }

@Injectable()
export class ArbitrageCalculator {
  hasArb_2bet(odds1: number, odds2: number): boolean {
    return ((1 / odds1) + (1 / odds2) < 1);
  }
  
  expectedProfit_2bet(odds1: number, odds2: number): number {
    const numerator = 1 - (1 / odds1) - (1 / odds2);
    const denominator = (1 / odds1) + (1 / odds2);
    return numerator / denominator;
  }
  
  hasArb_3bet(odds1: number, odds2: number, odds3: number): boolean {
    return ((1 / odds1) + (1 / odds2) + (1 / odds3) < 1);
  }
  
  expectedProfit_3bet(odds1: number, odds2: number, odds3: number): number {
    const numerator = 1 - (1 / odds1) - (1 / odds2) - (1 / odds3);
    const denominator = (1 / odds1) + (1 / odds2) + (1 / odds3);
    return numerator / denominator;
  }

  /**
   * This function splits money using the equal-payout methodology, rounding each leg's stake
   * to the most natural number by trying to round to a multiple of 10, then 5, then 1.
   */
  splitStakes(total: number, odds: number[], tolerance = 0.75): StakePlan | null {
    // Re-check arbitrage condition
    const q = odds.reduce((sum, o) => sum + 1 / o, 0);
    if (q >= 1) return null;
    
    // Define optimal equal-payout split and ROI
    const ideal = odds.map((o) => total / (o * q));
    const idealRoi = (1 - q) / q;

    let best: StakePlan | null = null;
    for (const step of [10, 5, 1]) {
      best = null;
      for (let mask = 0; mask < 1 << odds.length; mask++) {
        const stakes = ideal.map((x, i) =>
          (mask >> i) & 1 ? Math.ceil(x / step) * step : Math.floor(x / step) * step);
        if (stakes.some((s) => s <= 0)) continue;
        const totalWager = stakes.reduce((a, b) => a + b, 0);
        const profit = Math.min(...stakes.map((s, i) => s * odds[i])) - totalWager;
        const roi = profit / totalWager;
        if (profit > 0 && (!best || roi > best.roi)) best = { stakes, outlay: totalWager, profit, roi };
      }
      if (best && best.roi >= tolerance * idealRoi) return best;
    }
    return best;
  }
}

