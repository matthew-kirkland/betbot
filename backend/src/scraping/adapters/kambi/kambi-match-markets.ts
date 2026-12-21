export interface MatchMarket { criterionId: number; shape: '2way' | '3way'; lifetime: string }

export const MATCH_MARKETS: Record<string, { criterionId: number; shape: "2way" | "3way"; lifetime: string }[]> = {
  american_football: [
    { criterionId: 1001159990, shape: '2way', lifetime: 'FULL_TIME_OVERTIME' }, // Moneyline - Including Overtime
    { criterionId: 1004709447, shape: '2way', lifetime: 'FULL_TIME_OVERTIME' }, // Moneyline - Including Overtime
  ],
  australian_rules: [
    { criterionId: 1001313459, shape: '2way', lifetime: 'FULL_TIME' }, // Regular Time
  ],
  basketball: [
    { criterionId: 1001159732, shape: '2way', lifetime: 'FULL_TIME_OVERTIME' }, // Moneyline - Including Overtime
  ],
  bowling: [  // REVIEW
  ],
  boxing: [
    { criterionId: 1001159900, shape: '3way', lifetime: '-' }, // Bout Odds
  ],
  cricket: [  // REVIEW
    { criterionId: 1001214599, shape: '2way', lifetime: '-' }, // Match Odds
  ],
  darts: [
    { criterionId: 1004349706, shape: '2way', lifetime: '-' }, // Match Odds
  ],
  esports: [
    { criterionId: 1004800442, shape: '2way', lifetime: '-' }, // Match Odds
    { criterionId: 1004872214, shape: '2way', lifetime: '-' }, // Match Odds
    { criterionId: 1004708366, shape: '2way', lifetime: '-' }, // Match Odds
  ],
  football: [
    { criterionId: 1001159858, shape: '3way', lifetime: 'FULL_TIME' }, // Full Time
  ],
  gaelic_sports: [  // REVIEW
  ],
  handball: [
    { criterionId: 1001105805, shape: '3way', lifetime: 'FULL_TIME' }, // Full Time
  ],
  ice_hockey: [
    { criterionId: 1001105802, shape: '3way', lifetime: 'FULL_TIME' }, // Match Odds - Regular Time
  ],
  rugby_league: [
    { criterionId: 1001307493, shape: '2way', lifetime: 'FULL_TIME_OVERTIME' }, // Including Overtime
  ],
  rugby_union: [
    { criterionId: 1002174606, shape: '3way', lifetime: '-' }, // Regular Time (3-way)
  ],
  snooker: [  // REVIEW
  ],
  table_tennis: [
    { criterionId: 1001159993, shape: '2way', lifetime: '-' }, // Match Odds
  ],
  ufc_mma: [
    { criterionId: 1001160027, shape: '2way', lifetime: '-' }, // Bout Odds
  ],
  volleyball: [
    { criterionId: 1001160042, shape: '2way', lifetime: '-' }, // Match Odds
  ],
};
