import {
  CannotDeleteSelfError,
  UserHasRelatedDataError,
  UserNotFoundError,
} from '../../domain/errors';
import { IUserRepository } from '../../domain/repositories';

export interface DeleteUserDTO {
  userId: string;
  currentAdminId: string;
}

export class DeleteUserUseCase {
  constructor(private readonly userRepository: IUserRepository) {}

  public async execute(dto: DeleteUserDTO): Promise<void> {
    if (dto.userId === dto.currentAdminId) {
      throw new CannotDeleteSelfError();
    }

    const user = await this.userRepository.findById(dto.userId);
    if (!user) {
      throw new UserNotFoundError('User tidak ditemukan');
    }

    const hasEvents = await this.userRepository.hasCreatedEvents(dto.userId);
    if (hasEvents) {
      throw new UserHasRelatedDataError();
    }

    await this.userRepository.delete(dto.userId);
  }
}
