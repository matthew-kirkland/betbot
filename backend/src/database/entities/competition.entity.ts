import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Sport } from './sport.entity.js';

@Entity('competitions')
export class Competition {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', name: 'sport_id' })
  sportId: string;

  @ManyToOne(() => Sport, { nullable: false })
  @JoinColumn({ name: 'sport_id' })
  sport: Sport;

  @Column({ type: 'text' })
  name: string;
}
