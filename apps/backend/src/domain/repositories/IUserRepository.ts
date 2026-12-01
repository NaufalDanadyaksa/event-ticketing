import { User } from '../entities/User';
import { Role } from 'shared';

export interface FindUsersFilter {
  search?: string;
  role?: Role;
  skip?: number;
  take?: number;
}

export interface IUserRepository {
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  findAll(filters?: FindUsersFilter): Promise<{ users: User[]; total: number }>;
  countByRole(): Promise<{ total: number; admin: number; staff: number; user: number }>;
  hasCreatedEvents(userId: string): Promise<boolean>;
  create(user: User): Promise<User>;
  update(user: User): Promise<User>;
  delete(id: string): Promise<void>;
}
