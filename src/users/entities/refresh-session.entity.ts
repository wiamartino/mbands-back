import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from './user.entity';

/**
 * One logged-in device: holds the SHA-256 of its current refresh token.
 * A user can have several, so logging in on one device does not end the
 * session on another. Rows are deleted on logout, password change and
 * deactivation, and rotated (new hash) on every refresh.
 */
@Entity('refresh_session')
export class RefreshSession {
  @PrimaryGeneratedColumn()
  id: number;

  @Index('IDX_refresh_session_user')
  @ManyToOne(() => User, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ name: 'user_id' })
  userId: number;

  /** Hex SHA-256 of the refresh token; refresh tokens carry a random jti. */
  @Index('UQ_refresh_session_token_hash', { unique: true })
  @Column({ length: 64 })
  tokenHash: string;

  @Column({ type: 'timestamptz' })
  expiresAt: Date;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  lastUsedAt: Date | null;
}
