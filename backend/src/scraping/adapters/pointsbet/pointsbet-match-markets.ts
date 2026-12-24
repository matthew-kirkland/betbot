export interface MatchMarket { eventClassId: number; shape: '2way' | '3way'; includesOverTime: boolean }

export const MATCH_MARKETS: Record<string, MatchMarket[]> = {
  'american-football': [ // REVIEW
    { eventClassId: 570, shape: '2way', includesOverTime: false }, // Win Match Including Overtime
    { eventClassId: 18005, shape: '2way', includesOverTime: false }, // Moneyline
  ],
  'aussie-rules': [
    { eventClassId: 15165, shape: '2way', includesOverTime: false }, // Match Result
  ],
  'baseball': [
    { eventClassId: 83, shape: '2way', includesOverTime: false }, // Money Line
  ],
  'basketball': [ // REVIEW
    { eventClassId: 176, shape: '2way', includesOverTime: true }, // Head to Head
    { eventClassId: 18002, shape: '2way', includesOverTime: false }, // Moneyline
  ],
  'boxing': [
    { eventClassId: 25834, shape: '3way', includesOverTime: false }, // Fight Result
  ],
  'cricket': [ // REVIEW
    { eventClassId: 210, shape: '2way', includesOverTime: false }, // Match Winner
    { eventClassId: 209, shape: '3way', includesOverTime: false }, // Match Winner (3 way)
  ],
  'darts': [
    { eventClassId: 239, shape: '2way', includesOverTime: false }, // Match Winner (2 way)
  ],
  'e-sports': [
    { eventClassId: 17698, shape: '3way', includesOverTime: false }, // Numbered Game Match Result
  ],
  'ice-hockey': [
    { eventClassId: 479, shape: '2way', includesOverTime: false }, // Money Line OF
  ],
  'mma': [
    { eventClassId: 2014, shape: '2way', includesOverTime: false }, // Fight Result
  ],
  'rugby-league': [ // REVIEW
    { eventClassId: 26816, shape: '2way', includesOverTime: false }, // Match Result
  ],
  'rugby-union': [ // REVIEW
    { eventClassId: 804, shape: '2way', includesOverTime: false }, // Head to Head
  ],
  'soccer': [
    { eventClassId: 358, shape: '3way', includesOverTime: false }, // Match Result
  ],
  'table-tennis': [
    { eventClassId: 1121, shape: '2way', includesOverTime: false },
  ],
  'tennis': [ // REVIEW
    { eventClassId: 630, shape: '2way', includesOverTime: false }, // Match Result
  ],
  'volleyball': [
    { eventClassId: 873, shape: '2way', includesOverTime: false }, // Match Winner
  ],
};
