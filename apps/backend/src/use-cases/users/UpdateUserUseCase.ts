import bcrypt from 'bcrypt';
import { IUser, Role } from 'shared';
import {
  DuplicateEmailError,
  ForbiddenError,
  UserNotFoundError,
} from '../../domain/errors';
import { IUserRepository } from '../../domain/repositories';

export interface UpdateUserDTO {
  userId: string;
  currentAdminId: string;
  name?: string;
  email?: string;
  phone?: string | null;
  role?: Role;
  password?: string;
}

export class UpdateUserUseCase {
  constructor(private readonly userRepository: IUserRepository) {}

  public async execute(dto: UpdateUserDTO): Promise<IUser> {
    const user = await this.userRepository.findById(dto.userId);
    if (!user) {
      throw new UserNotFoundError('User tidak ditemukan');
    }

    if (
      dto.userId === dto.currentAdminId &&
      dto.role !== undefined &&
      dto.role !== Role.ADMIN
    ) {
      throw new ForbiddenError('Anda tidak dapat menurunkan role akun Anda sendiri');
    }

    let normalizedEmail: string | undefined;
    if (dto.email !== undefined) {
      normalizedEmail = dto.email.toLowerCase().trim();
      if (normalizedEmail !== user.email) {
        const existingUser = await this.userRepository.findByEmail(normalizedEmail);
        if (existingUser && existingUser.id !== user.id) {
          throw new DuplicateEmailError('Email sudah digunakan oleh akun lain');
        }
      }
    }

    let passwordHash: string | undefined;
    if (dto.password !== undefined && dto.password.trim() !== '') {
      const saltRounds = 12;
      passwordHash = await bcrypt.hash(dto.password, saltRounds);
    }

    user.updateByAdmin({
      name: dto.name,
      email: normalizedEmail,
      phone: dto.phone,
      role: dto.role,
      passwordHash,
    });

    const updatedUser = await this.userRepository.update(user);
    return updatedUser.toJSON();
  }
}
