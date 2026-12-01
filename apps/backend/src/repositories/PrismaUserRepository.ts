import { PrismaClient, User as PrismaUserModel, Prisma } from '@prisma/client';
import { IUserRepository, FindUsersFilter } from '../domain/repositories/IUserRepository';
import { User } from '../domain/entities/User';
import prisma from '../infrastructure/prisma';
import { Role } from 'shared';

export class PrismaUserRepository implements IUserRepository {
  constructor(private readonly client: PrismaClient = prisma) {}

  private toDomain(model: PrismaUserModel): User {
    return new User({
      id: model.id,
      email: model.email,
      passwordHash: model.passwordHash,
      name: model.name,
      phone: model.phone,
      role: model.role as Role,
      createdAt: model.createdAt,
      updatedAt: model.updatedAt,
    });
  }

  async findById(id: string): Promise<User | null> {
    const user = await this.client.user.findUnique({ where: { id } });
    return user ? this.toDomain(user) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const user = await this.client.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });
    return user ? this.toDomain(user) : null;
  }

  async findAll(filters?: FindUsersFilter): Promise<{ users: User[]; total: number }> {
    const where: Prisma.UserWhereInput = {};
    if (filters?.role) {
      where.role = filters.role as any;
    }
    if (filters?.search) {
      const search = filters.search.trim();
      if (search) {
        where.OR = [
          { name: { contains: search } },
          { email: { contains: search } },
          { phone: { contains: search } },
        ];
      }
    }

    const [users, total] = await Promise.all([
      this.client.user.findMany({
        where,
        skip: filters?.skip,
        take: filters?.take,
        orderBy: { createdAt: 'desc' },
      }),
      this.client.user.count({ where }),
    ]);

    return {
      users: users.map((u) => this.toDomain(u)),
      total,
    };
  }

  async countByRole(): Promise<{ total: number; admin: number; staff: number; user: number }> {
    const groups = await this.client.user.groupBy({
      by: ['role'],
      _count: { _all: true },
    });

    let admin = 0;
    let staff = 0;
    let user = 0;

    for (const group of groups) {
      if (group.role === Role.ADMIN) {
        admin = group._count._all;
      } else if (group.role === Role.STAFF) {
        staff = group._count._all;
      } else if (group.role === Role.USER) {
        user = group._count._all;
      }
    }

    return {
      total: admin + staff + user,
      admin,
      staff,
      user,
    };
  }

  async hasCreatedEvents(userId: string): Promise<boolean> {
    const count = await this.client.event.count({
      where: { createdById: userId },
    });
    return count > 0;
  }

  async create(user: User): Promise<User> {
    const created = await this.client.user.create({
      data: {
        id: user.id,
        email: user.email,
        passwordHash: user.passwordHash,
        name: user.name,
        phone: user.phone,
        role: user.role,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
    });
    return this.toDomain(created);
  }

  async update(user: User): Promise<User> {
    const updated = await this.client.user.update({
      where: { id: user.id },
      data: {
        email: user.email,
        name: user.name,
        phone: user.phone,
        role: user.role,
        passwordHash: user.passwordHash,
        updatedAt: user.updatedAt,
      },
    });
    return this.toDomain(updated);
  }

  async delete(id: string): Promise<void> {
    await this.client.user.delete({ where: { id } });
  }
}
