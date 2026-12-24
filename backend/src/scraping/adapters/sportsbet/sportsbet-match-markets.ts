export interface MatchMarket { marketSort: string; name: string; shape: '2way' | '3way' }

export const MATCH_MARKETS: Record<string, MatchMarket[]> = {
  american_football: [
    { marketSort: "HH", name: "Match Betting", shape: '2way' },
  ],
  afl: [
    { marketSort: "HH", name: "Head to Head", shape: '2way' },
  ],
  basketball: [
    { marketSort: "HH", name: "Match Betting", shape: '2way' },
  ],
  boxing: [
    { marketSort: "MR", name: "Boxing Match Betting", shape: '3way' },
  ],
  cricket: [ // REVIEW
    { marketSort: "HH", name: "Match Betting", shape: '2way' },
    { marketSort: "MR", name: "Match Odds", shape: '3way' },
  ],
  darts: [
    { marketSort: "HH", name: "Match Betting", shape: '2way' },
  ],
  e_basketball: [ // REVIEW
    { marketSort: "HH", name: "Match Betting", shape: '2way' },
  ],
  e_soccer: [
    { marketSort: "MR", name: "Match Betting 3-Way", shape: '3way' },
  ],
  e_sports: [
    { marketSort: "MR", name: "Match Betting 3-Way", shape: '3way' },
  ],
  ice_hockey: [ // REVIEW
    { marketSort: "MR", name: "3-Way Match Betting", shape: '3way' },
    { marketSort: "HH", name: "Moneyline", shape: '2way' },
  ],
  rugby_league: [ // REVIEW
    { marketSort: "HH", name: "Head to Head", shape: '2way' },
    { marketSort: "MR", name: "Match Betting", shape: '3way' },
  ],
  rugby_union: [
    { marketSort: "MR", name: "Match Betting", shape: '3way' },
  ],
  soccer: [
    { marketSort: "MR", name: "Win-Draw-Win", shape: '3way' },
  ],
  table_tennis: [
    { marketSort: "HH", name: "Match Betting", shape: '2way' },
  ],
  tennis: [
    { marketSort: "HH", name: "Match Betting", shape: '2way' },
  ],
  ufc: [
    { marketSort: "HH", name: "Match Betting", shape: '2way' },
  ],
  volleyball: [
    { marketSort: "HH", name: "Match Betting", shape: '2way' },
  ],
};
