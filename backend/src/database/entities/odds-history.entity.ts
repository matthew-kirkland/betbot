import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { type Outcome } from '../../scraping/types.js';
import { Bookmaker } from './bookmaker.entity.js';
import { Market } from './market.entity.js';
import { numericTransformer } from './numeric.transformer.js';

// The table has no primary key in init.sql. TypeORM entities need one declared, so all four
// identifying columns are marked as the key here. Write with repo.insert(), not repo.save().
@Entity('odds_history')
export class OddsHistory {
  @PrimaryColumn({ type: 'uuid', name: 'market_id' })
  marketId: string;

  @PrimaryColumn({ type: 'uuid', name: 'bookmaker_id' })
  bookmakerId: string;

  @PrimaryColumn({ type: 'text' })
  outcome: Outcome;

  @PrimaryColumn({ type: 'timestamptz', name: 'fetched_at' })
  fetchedAt: Date;

  @ManyToOne(() => Market, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'market_id' })
  market: Market;

  @ManyToOne(() => Bookmaker, { nullable: false })
  @JoinColumn({ name: 'bookmaker_id' })
  bookmaker: Bookmaker;

  @Column({ type: 'numeric', precision: 8, scale: 3, transformer: numericTransformer })
  price: number;
}
