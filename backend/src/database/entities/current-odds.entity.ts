import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { type Outcome } from '../../scraping/types.js';
import { Bookmaker } from './bookmaker.entity.js';
import { Market } from './market.entity.js';
import { numericTransformer } from './numeric.transformer.js';

@Entity('current_odds')
export class CurrentOdds {
  @PrimaryColumn({ type: 'uuid', name: 'market_id' })
  marketId: string;

  @PrimaryColumn({ type: 'uuid', name: 'bookmaker_id' })
  bookmakerId: string;

  @PrimaryColumn({ type: 'text' })
  outcome: Outcome;

  @ManyToOne(() => Market, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'market_id' })
  market: Market;

  @ManyToOne(() => Bookmaker, { nullable: false })
  @JoinColumn({ name: 'bookmaker_id' })
  bookmaker: Bookmaker;

  @Column({ type: 'numeric', precision: 8, scale: 3, transformer: numericTransformer })
  price: number;

  @Column({ type: 'timestamptz', name: 'fetched_at' })
  fetchedAt: Date;
}
