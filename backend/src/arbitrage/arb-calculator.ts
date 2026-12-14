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

@Injectable()
export class ArbitrageCalculator {
  hasArb_2bet(odds1: number, odds2: number): boolean {
    return ((1 / odds1) + (1 / odds2) < 1);
  }
  
  splitMoney_2bet(total: number, odds1: number, odds2: number): twoWayMoneySplit | null {
    const lowerBound = total / odds1;
    const upperBound = total - total / odds2;
    const money1 = this.findOptVal(lowerBound, upperBound);
    if (!money1) return null;
    
    return {
      money1: money1,
      money2: total - money1,
    };
  }
  
  expectedProfit_2bet(odds1: number, odds2: number): number {
    const numerator = 1 - (1 / odds1) - (1 / odds2);
    const denominator = (1 / odds1) + (1 / odds2);
    return numerator / denominator;
  }
  
  hasArb_3bet(odds1: number, odds2: number, odds3: number): boolean {
    return ((1 / odds1) + (1 / odds2) + (1 / odds3) < 1);
  }
  
  splitMoney_3bet(total: number, odds1: number, odds2: number, odds3: number): threeWayMoneySplit | null {
    const lowerBound_1 = total / odds1;
    const upperBound_1 = total - (total / odds2) - (total / odds3);
    const money1 = this.findOptVal(lowerBound_1, upperBound_1);
    if (!money1) return null;
  
    const lowerBound_2 = total / odds2;
    const upperBound_2 = total - (total / odds3) - money1;
    const money2 = this.findOptVal(lowerBound_2, upperBound_2);
    if (!money2) return null;
  
    return {
      money1: money1,
      money2: money2,
      money3: total - money1 - money2,
    };
  }
  
  expectedProfit_3bet(odds1: number, odds2: number, odds3: number): number {
    const numerator = 1 - (1 / odds1) - (1 / odds2) - (1 / odds3);
    const denominator = (1 / odds1) + (1 / odds2) + (1 / odds3);
    return numerator / denominator;
  }
  
  /**
   * This function finds the most "natural" bet between the upper and lower bound.
   * The most "natural" bet would be one that is a multiple of 10 (e.g $40). Then
   * the next most natural bet would be a multiple of 5 (e.g $15). Then the next
   * most natural bet would be a whole number (e.g $13). Placing a very exact bet
   * amount with decimals (e.g $13.88) is highly suspicious and will most likely
   * warrant a ban. Therefore, if the profit margin of the bet is so small that the
   * bet value must be a decimal, it is deemed to be too suspicious.
   * 
   * To spread profit evenly across different outcomes, we seek a non-suspicious
   * value that is close to the midpoint of the upper and lower bound.
   */
  findOptVal(lowerBound: number, upperBound: number): number | null {
    if (lowerBound == upperBound) return lowerBound;
  
    const average = (upperBound + lowerBound) / 2;
  
    /**
      * - If the upper and lower bound differ by at least 10, there must be a multiple of 10
      *   in between them.
      * - Otherwise, if they differ by at least 5, there must be a multiple of 5 in between
      *   them.
      * - Otherwise, if they differ by at least 1, there must be a multiple of 1 in between
      *   them.
      * - Otherwise, the bet is too suspicious and null is returned.
     */
    const gap = upperBound - lowerBound;
    const factor = gap >= 10 ? 10 :
                  (gap >= 5 ? 5 :
                  (gap >= 1 ? 1 :
                  null));
    if (!factor) return null;
  
    const closestMultiple = Math.round(average / factor) * factor;
    return Math.min(
      Math.max(closestMultiple, Math.ceil(lowerBound / factor) * factor),
      Math.floor(upperBound / factor) * factor
    );
  }
}

