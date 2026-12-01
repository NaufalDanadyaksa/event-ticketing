import { IUser } from 'shared';
import { UserNotFoundError } from '../../domain/errors';
import { IUserRepository } from '../../domain/repositories';

export interface GetUserDetailDTO {
  userId: string;
}

export class GetUserDetailUseCase {
  constructor(private readonly userRepository: IUserRepository) {}

  public async execute(dto: GetUserDetailDTO): Promise<IUser> {
    const user = await this.userRepository.findById(dto.userId);
    if (!user) {
      throw new UserNotFoundError('User tidak ditemukan');
    }

    return user.toJSON();
  }
}
