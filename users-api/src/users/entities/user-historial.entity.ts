import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
} from 'typeorm';

@Entity('user_historial')
export class UserHistorial {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  userId: number;

  @Column()
  accion: string;

  @Column({ type: 'jsonb', nullable: true })
  valoresAnteriores: Record<string, any>;

  @Column({ type: 'jsonb', nullable: true })
  valoresNuevos: Record<string, any>;

  @Column({ type: 'jsonb', nullable: true })
  camposModificados: string[];

  @CreateDateColumn()
  timestamp: Date;
}
