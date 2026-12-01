import { PublicEventJSON } from '../../domain/entities';
import { EventNotFoundError, EventNotStartedError } from '../../domain/errors';
import { IEventRepository } from '../../domain/repositories';

export interface EndEventDTO {
  eventId: string;
}

export class EndEventUseCase {
  constructor(private readonly eventRepository: IEventRepository) {}

  public async execute(dto: EndEventDTO): Promise<PublicEventJSON> {
    const event = await this.eventRepository.findById(dto.eventId);
    if (!event) {
      throw new EventNotFoundError('Event tidak ditemukan');
    }

    if (event.startedAt === null && !event.isStarted) {
      throw new EventNotStartedError('Event belum dimulai sehingga tidak dapat diakhiri');
    }

    event.end();
    const updated = await this.eventRepository.update(event);
    return updated.toPublicJSON();
  }
}
