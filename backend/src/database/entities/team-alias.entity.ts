import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { Bookmaker } from './bookmaker.entity.js';
import { Team } from './team.entity.js';

@Entity('team_aliases')
export class TeamAlias {
  @PrimaryColumn({ type: 'uuid', name: 'bookmaker_id' })
  bookmakerId: string;

  @PrimaryColumn({ type: 'text' })
  alias: string;

  @Column({ type: 'uuid', name: 'team_id' })
  teamId: string;

  @ManyToOne(() => Bookmaker, { nullable: false })
  @JoinColumn({ name: 'bookmaker_id' })
  bookmaker: Bookmaker;

  @ManyToOne(() => Team, { nullable: false })
  @JoinColumn({ name: 'team_id' })
  team: Team;
}
