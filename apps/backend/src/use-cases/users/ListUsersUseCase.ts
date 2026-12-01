import { IAdminUserListResponse, Role } from 'shared';
import { IUserRepository } from '../../domain/repositories';

export interface ListUsersDTO {
  search?: string;
  role?: Role;
  page?: number;
  limit?: number;
}

export class ListUsersUseCase {
  constructor(private readonly userRepository: IUserRepository) {}

  public async execute(dto: ListUsersDTO = {}): Promise<IAdminUserListResponse> {
    const page = Math.max(1, dto.page ?? 1);
    const limit = Math.max(1, dto.limit ?? 10);
    const skip = (page - 1) * limit;

    const [{ users, total }, stats] = await Promise.all([
      this.userRepository.findAll({
        search: dto.search,
        role: dto.role,
        skip,
        take: limit,
      }),
      this.userRepository.countByRole(),
    ]);

    return {
      users: users.map((user) => user.toJSON()),
      total,
      page,
      limit,
      stats,
    };
  }
}
