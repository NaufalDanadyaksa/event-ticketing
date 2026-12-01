import { v4 as uuidv4 } from 'uuid';
import { RegistrationStatus, CheckInStatus, AttendanceStatus } from 'shared';
import { Registration } from '../../domain/entities';
import {
  EventNotFoundError,
  RegistrationDeadlinePassedError,
  EventQuotaFullError,
  UserAlreadyRegisteredError,
} from '../../domain/errors';
import { IEventRepository, IRegistrationRepository } from '../../domain/repositories';
import { EmailService } from '../../services';
import { generateTicketCode } from '../../utils';

export interface RegisterAttendeeDTO {
  eventId: string;
  name: string;
  email: string;
  phone: string;
  userId?: string | null;
  appUrl?: string;
}

export class RegisterAttendeeUseCase {
  constructor(
    private readonly registrationRepository: IRegistrationRepository,
    private readonly eventRepository: IEventRepository,
    private readonly emailService?: EmailService
  ) {}

  public async execute(dto: RegisterAttendeeDTO): Promise<Registration> {
    const email = dto.email.toLowerCase().trim();

    // Atomic transaction with FOR UPDATE row lock on Event to prevent overbooking & duplicate registration race conditions
    const { registration: saved, event } = await this.registrationRepository.registerWithEventLock({
      eventId: dto.eventId,
      email,
      countedStatuses: [RegistrationStatus.CONFIRMED, RegistrationStatus.PAYMENT_SUBMITTED],
      buildRegistration: ({ isPaid }) => {
        const status = isPaid ? RegistrationStatus.WAITING_PAYMENT : RegistrationStatus.CONFIRMED;
        const approvedAt = status === RegistrationStatus.CONFIRMED ? new Date() : null;
        const ticketCode = !isPaid ? generateTicketCode() : null;
        const magicToken = uuidv4();

        return new Registration({
          id: uuidv4(),
          ticketCode,
          magicToken,
          eventId: dto.eventId,
          userId: dto.userId ?? null,
          name: dto.name.trim(),
          email,
          phone: dto.phone.trim(),
          status,
          paymentProofUrl: null,
          rejectionReason: null,
          approvedAt,
          approvedByAdminId: null,
          checkInStatus: CheckInStatus.NOT_CHECKED_IN,
          checkedInAt: null,
          checkedInByStaffId: null,
          attendanceStatus: AttendanceStatus.ABSENT,
          attendedAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
      },
    });

    // If free event (automatically CONFIRMED), dispatch email in background
    if (saved.isConfirmed() && this.emailService) {
      this.emailService
        .sendTicketEmail(saved.email, {
          recipientName: saved.name,
          recipientEmail: saved.email,
          recipientPhone: saved.phone,
          ticketCode: saved.ticketCode || '',
          magicToken: saved.magicToken,
          eventTitle: event.title,
          eventSlug: event.slug,
          eventStartDate: event.eventStartDate,
          eventEndDate: event.eventEndDate,
          eventLocation: event.location,
          qrCodeDataUrl: '',
          appUrl: dto.appUrl,
        })
        .catch((error) => {
          console.error('[RegisterAttendeeUseCase] Error sending ticket email:', error);
        });
    }

    return saved;
  }
}
