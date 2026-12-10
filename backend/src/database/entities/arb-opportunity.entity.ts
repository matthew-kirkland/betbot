import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Outcome } from '../../scraping/types.js';
import { Market } from './market.entity.js';
import { numericTransformer } from './numeric.transformer.js';

// Shape of each element in the `legs` JSONB column. Self-contained so alerts need no joins.
export interface ArbLeg {
  outcome: Outcome;
  bookmakerId: string;
  bookmaker: string;
  price: number;
  stakePct: number;
  url: string | null;
  fetchedAt: string;
}

@Entity('arb_opportunities')
export class ArbOpportunity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', name: 'market_id' })
  marketId: string;

  @ManyToOne(() => Market, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'market_id' })
  market: Market;

  @Column({ type: 'jsonb' })
  legs: ArbLeg[];

  @Column({ type: 'numeric', precision: 8, scale: 4, name: 'profit_pct', transformer: numericTransformer })
  profitPct: number;

  @Column({ type: 'timestamptz', name: 'first_seen', default: () => 'now()' })
  firstSeen: Date;

  @Column({ type: 'timestamptz', name: 'last_seen', default: () => 'now()' })
  lastSeen: Date;

  @Column({ type: 'timestamptz', name: 'notified_at', nullable: true })
  notifiedAt: Date | null;

  // NULL = still open
  @Column({ type: 'timestamptz', name: 'ended_at', nullable: true })
  endedAt: Date | null;
}
