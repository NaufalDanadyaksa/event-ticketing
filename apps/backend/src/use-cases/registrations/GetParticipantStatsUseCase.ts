import { IRegistrationStats } from 'shared';
import { IRegistrationRepository } from '../../domain/repositories';

export interface GetParticipantStatsDTO {
  eventId?: string;
  search?: string;
}

export class GetParticipantStatsUseCase {
  constructor(private readonly registrationRepository: IRegistrationRepository) {}

  public async execute(dto: GetParticipantStatsDTO = {}): Promise<IRegistrationStats> {
    return this.registrationRepository.getStats({
      eventId: dto.eventId,
      search: dto.search,
    });
  }
}
