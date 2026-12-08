export class Calculator {
  static hasArb_2bet(odds1: number, odds2: number): boolean {
    return ((1 / odds1) + (1 / odds2) < 1);
  }

  static splitMoney_2bet(total: number, odds1: number, odds2: number) {
    const lowerBound: number = total / odds1;
    const upperBound: number = total - total / odds2;
    const money1: number | null = this.findOptVal(lowerBound, upperBound);
    if (!money1) return null;
    
    const money2: number = total - money1;
    return {
      money1: money1,
      money2: money2,
    };
  }

  static expectedProfit_2bet(odds1: number, odds2: number): number {
    return (1 - (1 / odds1) - (1 / odds2));
  }

  static hasArb_3bet(odds1: number, odds2: number, odds3: number): boolean {
    return ((1 / odds1) + (1 / odds2) + (1 / odds3) < 1);
  }

  static splitMoney_3bet(total: number, odds1: number, odds2: number, odds3: number) {
    const lowerBound_1: number = total / odds1;
    const upperBound_1: number = total - (total / odds2) - (total / odds3);
    const money1: number | null = this.findOptVal(lowerBound_1, upperBound_1);
    if (!money1) return null;

    const lowerBound_2: number = total / odds2;
    const upperBound_2: number = total - (total / odds3) - money1;
    const money2: number | null = this.findOptVal(lowerBound_2, upperBound_2);
    if (!money2) return null;

    const money3: number = total - money1 - money2;
    return {
      money1: money1,
      money2: money2,
      money3: money3,
    };
  }

  static expectedProfit_3bet(odds1: number, odds2: number, odds3: number): number {
    return (1 - (1 / odds1) - (1 / odds2) - (1 / odds3));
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
   * - If the upper and lower bound differ by at least 10, there must be a multiple of 10
   *   in between them.
   * - Otherwise, if they differ by at least 5, there must be a multiple of 5 in between
   *   them.
   * - Otherwise, if they differ by at least 1, there must be a multiple of 1 in between
   *   them.
   * - Otherwise, the bet is too suspicious and null is returned.
   * 
   * To generally spread profit evenly across different outcomes, we seek a non-suspicious
   * value that is close to the midpoint of the upper and lower bound.
   */
  static findOptVal(lowerBound: number, upperBound: number): number | null {
    if (lowerBound == upperBound) return lowerBound;

    const average: number = (upperBound + lowerBound) / 2;
    let value, closestMultiple: number;
    if (upperBound - lowerBound >= 10) {
      // Find the closest multiple of 10 to the midpoint of upper and lower bound
      closestMultiple = Math.round(average / 10) * 10;
      value = Math.min(Math.max(closestMultiple, Math.ceil(lowerBound / 10) * 10), Math.floor(upperBound / 10) * 10);
    } else if (upperBound - lowerBound >= 5) {
      // Find the closest multiple of 5 to the midpoint of upper and lower bound
      closestMultiple = Math.round(average / 5) * 5;
      value = Math.min(Math.max(closestMultiple, Math.ceil(lowerBound / 5) * 5), Math.floor(upperBound / 5) * 5);
    } else if (upperBound - lowerBound >= 1) {
      // Find the closest multiple of 1 to the midpoint of upper and lower bound
      closestMultiple = Math.ceil(average);
      value = Math.min(Math.max(closestMultiple, Math.ceil(lowerBound)), Math.floor(upperBound));
    } else {
      return null;
    }
    return value;
  }
}
