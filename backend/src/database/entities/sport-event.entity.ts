import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Competition } from './competition.entity.js';
import { Team } from './team.entity.js';

// Named SportEvent (not Event) so it doesn't shadow the global DOM/Node `Event` class.
@Entity('events')
export class SportEvent {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', name: 'competition_id' })
  competitionId: string;

  @ManyToOne(() => Competition, { nullable: false })
  @JoinColumn({ name: 'competition_id' })
  competition: Competition;

  @Column({ type: 'uuid', name: 'home_team_id' })
  homeTeamId: string;

  @ManyToOne(() => Team, { nullable: false })
  @JoinColumn({ name: 'home_team_id' })
  homeTeam: Team;

  @Column({ type: 'uuid', name: 'away_team_id' })
  awayTeamId: string;

  @ManyToOne(() => Team, { nullable: false })
  @JoinColumn({ name: 'away_team_id' })
  awayTeam: Team;

  @Column({ type: 'timestamptz', name: 'start_time' })
  startTime: Date;
}
