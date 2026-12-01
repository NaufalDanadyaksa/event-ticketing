import { Role } from '../enums';

export interface IUser {
  id: string;
  email: string;
  name: string;
  phone?: string | null;
  role: Role;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface IAuthResponse {
  accessToken: string;
  user: IUser;
}

export interface IUserProfile {
  id: string;
  email: string;
  name: string;
  phone?: string | null;
  role: Role;
}

export interface IUserStats {
  total: number;
  admin: number;
  staff: number;
  user: number;
}

export interface IAdminUserListResponse {
  users: IUser[];
  total: number;
  page: number;
  limit: number;
  stats: IUserStats;
}
