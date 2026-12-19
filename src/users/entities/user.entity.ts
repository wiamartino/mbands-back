import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  ManyToMany,
  JoinTable,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Index,
  Check,
} from 'typeorm';
import { ApiProperty, ApiHideProperty } from '@nestjs/swagger';
import { Exclude } from 'class-transformer';
import { Role } from './role.entity';

@Entity()
@Index(['username'])
@Index(['email'])
// Usernames and emails are stored in lower case, so "Alice" and "alice"
// can't be two accounts
@Check('CHK_user_username_lower', `"username" = lower("username")`)
@Check('CHK_user_email_lower', `"email" = lower("email")`)
export class User {
  @ApiProperty({
    description: 'Unique identifier for the user',
    example: 1,
  })
  @PrimaryGeneratedColumn()
  userId: number;

  @ApiProperty({
    description: 'Unique username',
    example: 'john_doe',
    maxLength: 50,
  })
  @Column({ unique: true, length: 50 })
  username: string;

  @ApiHideProperty()
  @Exclude()
  @Column({ length: 255 })
  password: string;

  /**
   * Increased on logout, password change and deactivation. Access tokens
   * carry the value they were issued with and stop working once it moves on,
   * so existing sessions end at once (exactly, not to the second).
   */
  @ApiHideProperty()
  @Exclude()
  @Column({ type: 'int', default: 0 })
  sessionVersion: number;

  @ApiProperty({
    description: 'Email address',
    example: 'john.doe@example.com',
    maxLength: 255,
  })
  @Column({ unique: true, length: 255 })
  email: string;

  @ApiProperty({
    description: 'First name',
    example: 'John',
    maxLength: 100,
    required: false,
  })
  @Column({ nullable: true, length: 100 })
  firstName: string;

  @ApiProperty({
    description: 'Last name',
    example: 'Doe',
    maxLength: 100,
    required: false,
  })
  @Column({ nullable: true, length: 100 })
  lastName: string;

  @ApiProperty({
    description: 'Whether the user account is active',
    example: true,
    default: true,
  })
  @Column({ default: true })
  isActive: boolean;

  @ApiProperty({
    description: 'Last login timestamp',
    example: '2023-01-01T00:00:00.000Z',
    required: false,
  })
  @Column({ type: 'timestamptz', nullable: true })
  lastLoginAt: Date;

  @ApiProperty({
    description: 'Date when the user account was created',
    example: '2023-01-01T00:00:00.000Z',
  })
  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @ApiProperty({
    description: 'Date when the user account was last updated',
    example: '2023-01-01T00:00:00.000Z',
  })
  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;

  @ApiProperty({
    description: 'Date when the user account was soft deleted',
    example: '2023-01-01T00:00:00.000Z',
    required: false,
  })
  @DeleteDateColumn({ type: 'timestamptz' })
  deletedAt?: Date;

  @ApiProperty({
    description: 'Roles assigned to the user',
    type: () => [Role],
  })
  @ManyToMany(() => Role, (role) => role.users)
  @JoinTable()
  roles: Role[];
}
