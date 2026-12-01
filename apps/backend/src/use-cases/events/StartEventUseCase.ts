import { PublicEventJSON } from '../../domain/entities';
import { EventNotFoundError } from '../../domain/errors';
import { IEventRepository } from '../../domain/repositories';

export interface StartEventDTO {
  eventId: string;
}

export class StartEventUseCase {
  constructor(private readonly eventRepository: IEventRepository) {}

  public async execute(dto: StartEventDTO): Promise<PublicEventJSON> {
    const event = await this.eventRepository.findById(dto.eventId);
    if (!event) {
      throw new EventNotFoundError('Event tidak ditemukan');
    }

    event.start();
    const updated = await this.eventRepository.update(event);
    return updated.toPublicJSON();
  }
}
