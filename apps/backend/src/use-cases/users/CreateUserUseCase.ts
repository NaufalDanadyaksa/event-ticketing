import bcrypt from 'bcrypt';
import { v4 as uuidv4 } from 'uuid';
import { IUser, Role } from 'shared';
import { User } from '../../domain/entities';
import { DuplicateEmailError } from '../../domain/errors';
import { IUserRepository } from '../../domain/repositories';

export interface CreateUserDTO {
  name: string;
  email: string;
  password: string;
  phone?: string | null;
  role: Role;
}

export class CreateUserUseCase {
  constructor(private readonly userRepository: IUserRepository) {}

  public async execute(dto: CreateUserDTO): Promise<IUser> {
    const email = dto.email.toLowerCase().trim();

    const existingUser = await this.userRepository.findByEmail(email);
    if (existingUser) {
      throw new DuplicateEmailError('Email sudah digunakan oleh akun lain');
    }

    const saltRounds = 12;
    const passwordHash = await bcrypt.hash(dto.password, saltRounds);

    const now = new Date();
    const user = new User({
      id: uuidv4(),
      email,
      passwordHash,
      name: dto.name.trim(),
      phone: dto.phone ? dto.phone.trim() : null,
      role: dto.role,
      createdAt: now,
      updatedAt: now,
    });

    const createdUser = await this.userRepository.create(user);
    return createdUser.toJSON();
  }
}
