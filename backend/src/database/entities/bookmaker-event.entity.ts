import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { Bookmaker } from './bookmaker.entity.js';
import { SportEvent } from './sport-event.entity.js';

@Entity('bookmaker_events')
export class BookmakerEvent {
  @PrimaryColumn({ type: 'uuid', name: 'bookmaker_id' })
  bookmakerId: string;

  @PrimaryColumn({ type: 'text', name: 'external_id' })
  externalId: string;

  @ManyToOne(() => Bookmaker, { nullable: false })
  @JoinColumn({ name: 'bookmaker_id' })
  bookmaker: Bookmaker;

  // NULL = not yet matched to a canonical event
  @Column({ type: 'uuid', name: 'event_id', nullable: true })
  eventId: string | null;

  @ManyToOne(() => SportEvent, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'event_id' })
  event: SportEvent | null;

  @Column({ type: 'text', name: 'raw_home_name' })
  rawHomeName: string;

  @Column({ type: 'text', name: 'raw_away_name' })
  rawAwayName: string;

  @Column({ type: 'text', name: 'raw_competition', nullable: true })
  rawCompetition: string | null;

  @Column({ type: 'text', nullable: true })
  url: string | null;

  @Column({ type: 'timestamptz', name: 'start_time' })
  startTime: Date;
}
