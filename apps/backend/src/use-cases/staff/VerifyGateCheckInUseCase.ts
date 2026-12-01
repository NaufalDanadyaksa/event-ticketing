import { CheckInStatus } from 'shared';
import { Registration, Event } from '../../domain/entities';
import {
  RegistrationNotFoundError,
  TicketNotConfirmedError,
  TicketAlreadyCheckedInError,
  EventNotFoundError,
  EventNotStartedError,
  EventAlreadyEndedError,
  EventNotPublishedError,
} from '../../domain/errors';
import { IRegistrationRepository, IEventRepository } from '../../domain/repositories';

export interface VerifyGateCheckInDTO {
  ticketCode: string;
  staffId: string;
}

export interface GateCheckInResult {
  registration: Registration;
  event?: Event | null;
  message: string;
}

export class VerifyGateCheckInUseCase {
  constructor(
    private readonly registrationRepository: IRegistrationRepository,
    private readonly eventRepository: IEventRepository
  ) {}

  public async execute(dto: VerifyGateCheckInDTO): Promise<GateCheckInResult> {
    const code = dto.ticketCode.trim().toUpperCase();

    // 1. Find registration by ticket code
    const registration = await this.registrationRepository.findByTicketCode(code);
    if (!registration) {
      throw new RegistrationNotFoundError('Tiket dengan kode tersebut tidak ditemukan');
    }

    // 2. Validate ticket is confirmed
    if (!registration.isConfirmed()) {
      throw new TicketNotConfirmedError(
        `Tiket belum dikonfirmasi (status saat ini: ${registration.status})`
      );
    }

    // 3. Fetch event and validate check-in availability
    const event = await this.eventRepository.findById(registration.eventId);
    if (!event) {
      throw new EventNotFoundError('Event tidak ditemukan');
    }

    const openStatus = event.isOpenForCheckInAndAttendance();
    if (!openStatus.allowed) {
      if (openStatus.reason === 'NOT_STARTED') {
        throw new EventNotStartedError(
          `Event "${event.title}" belum dimulai oleh Admin. Check-in hanya dapat dilakukan setelah event dimulai.`
        );
      }
      if (openStatus.reason === 'ENDED') {
        throw new EventAlreadyEndedError(
          `Event "${event.title}" telah berakhir. Check-in gerbang sudah ditutup.`
        );
      }
      if (openStatus.reason === 'NOT_PUBLISHED') {
        throw new EventNotPublishedError(
          `Event "${event.title}" belum dipublikasikan.`
        );
      }
    }

    // 4. Ensure attendee has not already checked in
    if (registration.checkInStatus === CheckInStatus.CHECKED_IN) {
      const checkedInTime = registration.checkedInAt
        ? registration.checkedInAt.toLocaleTimeString('id-ID')
        : '';
      throw new TicketAlreadyCheckedInError(
        `Tiket sudah pernah di-check in sebelumnya pada ${checkedInTime}`
      );
    }

    // 5. Update check-in status
    registration.checkIn(dto.staffId);
    const updatedRegistration = await this.registrationRepository.update(registration);

    return {
      registration: updatedRegistration,
      event,
      message: 'Check-in gerbang masuk berhasil diverifikasi',
    };
  }
}
