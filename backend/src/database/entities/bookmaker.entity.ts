import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity('bookmakers')
export class Bookmaker {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'text' })
  name: string;

  @Column({ type: 'text', name: 'base_url' })
  baseUrl: string;
}
