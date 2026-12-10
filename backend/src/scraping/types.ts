export type Outcome = 'home' | 'draw' | 'away';

export interface NormalizedEvent {
  externalId: string;
  sport: string;
  rawCompetition?: string;
  rawHomeName: string;
  rawAwayName: string;
  startTime: Date;
  url: string;
  prices: Partial<Record<Outcome, number>>;
}

export interface BookmakerAdapter {
  readonly name: string;
  readonly intervalMs: number;
  fetch(): Promise<NormalizedEvent[]>;
}

export const BOOKMAKER_ADAPTERS = Symbol('BOOKMAKER_ADAPTERS');
