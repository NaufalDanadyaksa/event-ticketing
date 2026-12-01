import { PrismaClient, Registration as PrismaRegistrationModel, Prisma } from '@prisma/client';
import { IRegistrationRepository, FindRegistrationsFilter, RegisterWithLockResult } from '../domain/repositories/IRegistrationRepository';
import { Registration } from '../domain/entities/Registration';
import {
  EventNotFoundError,
  RegistrationDeadlinePassedError,
  EventQuotaFullError,
  UserAlreadyRegisteredError,
} from '../domain/errors';
import prisma from '../infrastructure/prisma';
import { RegistrationStatus, CheckInStatus, AttendanceStatus, IRegistrationStats } from 'shared';

export class PrismaRegistrationRepository implements IRegistrationRepository {
  constructor(private readonly client: PrismaClient = prisma) {}

  private toDomain(model: PrismaRegistrationModel): Registration {
    return new Registration({
      id: model.id,
      ticketCode: model.ticketCode,
      magicToken: model.magicToken,
      eventId: model.eventId,
      userId: model.userId,
      name: model.name,
      email: model.email,
      phone: model.phone,
      status: model.status as RegistrationStatus,
      paymentProofUrl: model.paymentProofUrl,
      rejectionReason: model.rejectionReason,
      approvedAt: model.approvedAt,
      approvedByAdminId: model.approvedByAdminId,
      checkInStatus: model.checkInStatus as CheckInStatus,
      checkedInAt: model.checkedInAt,
      checkedInByStaffId: model.checkedInByStaffId,
      attendanceStatus: model.attendanceStatus as AttendanceStatus,
      attendedAt: model.attendedAt,
      createdAt: model.createdAt,
      updatedAt: model.updatedAt,
    });
  }

  async findById(id: string): Promise<Registration | null> {
    const reg = await this.client.registration.findUnique({ where: { id } });
    return reg ? this.toDomain(reg) : null;
  }

  async findByTicketCode(ticketCode: string): Promise<Registration | null> {
    if (!ticketCode) return null;
    const reg = await this.client.registration.findUnique({ where: { ticketCode } });
    return reg ? this.toDomain(reg) : null;
  }

  async findByMagicToken(magicToken: string): Promise<Registration | null> {
    const reg = await this.client.registration.findUnique({ where: { magicToken } });
    return reg ? this.toDomain(reg) : null;
  }

  async findByEventAndEmail(eventId: string, email: string): Promise<Registration | null> {
    const reg = await this.client.registration.findFirst({
      where: {
        eventId,
        email: email.toLowerCase().trim(),
      },
    });
    return reg ? this.toDomain(reg) : null;
  }

  async findAll(filters: FindRegistrationsFilter): Promise<Registration[]> {
    const where: Prisma.RegistrationWhereInput = {};
    if (filters.eventId) {
      where.eventId = filters.eventId;
    }
    if (filters.status) {
      where.status = filters.status as any;
    }
    if (filters.checkInStatus) {
      where.checkInStatus = filters.checkInStatus as any;
    }
    if (filters.attendanceStatus) {
      where.attendanceStatus = filters.attendanceStatus as any;
    }
    if (filters.userId) {
      where.userId = filters.userId;
    }
    if (filters.search) {
      const search = filters.search.trim();
      where.OR = [
        { name: { contains: search } },
        { email: { contains: search } },
        { ticketCode: { contains: search } },
      ];
    }

    const list = await this.client.registration.findMany({
      where,
      skip: filters.skip,
      take: filters.take,
      orderBy: { createdAt: 'desc' },
    });

    return list.map(r => this.toDomain(r));
  }

  async findAllByEvent(
    eventId?: string,
    status?: RegistrationStatus,
    options?: {
      skip?: number;
      take?: number;
      search?: string;
      checkInStatus?: CheckInStatus;
      attendanceStatus?: AttendanceStatus;
    }
  ): Promise<Registration[]> {
    const where: Prisma.RegistrationWhereInput = {};
    if (eventId) {
      where.eventId = eventId;
    }
    if (status) {
      where.status = status as any;
    }
    if (options?.checkInStatus) {
      where.checkInStatus = options.checkInStatus as any;
    }
    if (options?.attendanceStatus) {
      where.attendanceStatus = options.attendanceStatus as any;
    }
    if (options?.search) {
      const search = options.search.trim();
      if (search) {
        where.OR = [
          { name: { contains: search } },
          { email: { contains: search } },
          { ticketCode: { contains: search } },
        ];
      }
    }

    const list = await this.client.registration.findMany({
      where,
      skip: options?.skip,
      take: options?.take,
      orderBy: { createdAt: 'desc' },
    });

    return list.map(r => this.toDomain(r));
  }

  async getStats(filters?: { eventId?: string; search?: string }): Promise<IRegistrationStats> {
    const where: Prisma.RegistrationWhereInput = {};
    if (filters?.eventId) {
      where.eventId = filters.eventId;
    }
    if (filters?.search) {
      const search = filters.search.trim();
      if (search) {
        where.OR = [
          { name: { contains: search } },
          { email: { contains: search } },
          { ticketCode: { contains: search } },
        ];
      }
    }

    const [statusGroups, checkInGroups, attendanceGroups] = await Promise.all([
      this.client.registration.groupBy({
        by: ['status'],
        where,
        _count: { _all: true },
      }),
      this.client.registration.groupBy({
        by: ['checkInStatus'],
        where,
        _count: { _all: true },
      }),
      this.client.registration.groupBy({
        by: ['attendanceStatus'],
        where,
        _count: { _all: true },
      }),
    ]);

    const stats: IRegistrationStats = {
      total: 0,
      confirmed: 0,
      waitingPayment: 0,
      paymentSubmitted: 0,
      rejected: 0,
      cancelled: 0,
      checkedIn: 0,
      notCheckedIn: 0,
      attended: 0,
      absent: 0,
    };

    for (const group of statusGroups) {
      const count = group._count._all;
      stats.total += count;
      if (group.status === RegistrationStatus.CONFIRMED) stats.confirmed = count;
      else if (group.status === RegistrationStatus.WAITING_PAYMENT) stats.waitingPayment = count;
      else if (group.status === RegistrationStatus.PAYMENT_SUBMITTED) stats.paymentSubmitted = count;
      else if (group.status === RegistrationStatus.REJECTED) stats.rejected = count;
      else if (group.status === RegistrationStatus.CANCELLED) stats.cancelled = count;
    }

    for (const group of checkInGroups) {
      const count = group._count._all;
      if (group.checkInStatus === CheckInStatus.CHECKED_IN) stats.checkedIn = count;
      else if (group.checkInStatus === CheckInStatus.NOT_CHECKED_IN) stats.notCheckedIn = count;
    }

    for (const group of attendanceGroups) {
      const count = group._count._all;
      if (group.attendanceStatus === AttendanceStatus.ATTENDED) stats.attended = count;
      else if (group.attendanceStatus === AttendanceStatus.ABSENT) stats.absent = count;
    }

    return stats;
  }

  async findByUserId(userId: string): Promise<Registration[]> {
    const list = await this.client.registration.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
    return list.map(r => this.toDomain(r));
  }

  async countByEventId(eventId: string, statuses?: RegistrationStatus[]): Promise<number> {
    const where: Prisma.RegistrationWhereInput = { eventId };
    if (statuses && statuses.length > 0) {
      where.status = { in: statuses as any };
    }
    return this.client.registration.count({ where });
  }

  async create(registration: Registration): Promise<Registration> {
    const created = await this.client.registration.create({
      data: {
        id: registration.id,
        ticketCode: registration.ticketCode,
        magicToken: registration.magicToken,
        eventId: registration.eventId,
        userId: registration.userId,
        name: registration.name,
        email: registration.email,
        phone: registration.phone,
        status: registration.status,
        paymentProofUrl: registration.paymentProofUrl,
        rejectionReason: registration.rejectionReason,
        approvedAt: registration.approvedAt,
        approvedByAdminId: registration.approvedByAdminId,
        checkInStatus: registration.checkInStatus,
        checkedInAt: registration.checkedInAt,
        checkedInByStaffId: registration.checkedInByStaffId,
        attendanceStatus: registration.attendanceStatus,
        attendedAt: registration.attendedAt,
        createdAt: registration.createdAt,
        updatedAt: registration.updatedAt,
      },
    });
    return this.toDomain(created);
  }

  async update(registration: Registration): Promise<Registration> {
    const updated = await this.client.registration.update({
      where: { id: registration.id },
      data: {
        ticketCode: registration.ticketCode,
        status: registration.status,
        paymentProofUrl: registration.paymentProofUrl,
        rejectionReason: registration.rejectionReason,
        approvedAt: registration.approvedAt,
        approvedByAdminId: registration.approvedByAdminId,
        checkInStatus: registration.checkInStatus,
        checkedInAt: registration.checkedInAt,
        checkedInByStaffId: registration.checkedInByStaffId,
        attendanceStatus: registration.attendanceStatus,
        attendedAt: registration.attendedAt,
        updatedAt: registration.updatedAt,
      },
    });
    return this.toDomain(updated);
  }

  async registerWithEventLock(params: {
    eventId: string;
    email: string;
    countedStatuses: RegistrationStatus[];
    buildRegistration: (lockedEvent: { isPaid: boolean }) => Registration;
  }): Promise<RegisterWithLockResult> {
    return this.client.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<
        Array<{
          id: string;
          title: string;
          slug: string;
          isPaid: boolean | number;
          maxParticipants: number;
          registrationDeadline: Date;
          eventStartDate: Date;
          eventEndDate: Date;
          location: string;
          isPublished: boolean | number;
        }>
      >`SELECT id, title, slug, isPaid, maxParticipants, registrationDeadline, eventStartDate, eventEndDate, location, isPublished FROM events WHERE id = ${params.eventId} FOR UPDATE`;

      const eventRow = rows[0];
      if (!eventRow || !Boolean(eventRow.isPublished)) {
        throw new EventNotFoundError('Event tidak ditemukan');
      }

      if (new Date() > new Date(eventRow.registrationDeadline)) {
        throw new RegistrationDeadlinePassedError('Batas waktu pendaftaran event telah berakhir');
      }

      const registeredCount = await tx.registration.count({
        where: {
          eventId: params.eventId,
          status: { in: params.countedStatuses as any },
        },
      });

      if (eventRow.maxParticipants > 0 && registeredCount >= eventRow.maxParticipants) {
        throw new EventQuotaFullError('Kuota pendaftaran event telah penuh');
      }

      const existingRegistration = await tx.registration.findFirst({
        where: {
          eventId: params.eventId,
          email: params.email.toLowerCase().trim(),
        },
      });

      if (
        existingRegistration &&
        existingRegistration.status !== RegistrationStatus.CANCELLED &&
        existingRegistration.status !== RegistrationStatus.REJECTED
      ) {
        throw new UserAlreadyRegisteredError('Email ini sudah terdaftar pada event ini');
      }

      const registration = params.buildRegistration({ isPaid: Boolean(eventRow.isPaid) });

      const created = await tx.registration.create({
        data: {
          id: registration.id,
          ticketCode: registration.ticketCode,
          magicToken: registration.magicToken,
          eventId: registration.eventId,
          userId: registration.userId,
          name: registration.name,
          email: registration.email,
          phone: registration.phone,
          status: registration.status,
          paymentProofUrl: registration.paymentProofUrl,
          rejectionReason: registration.rejectionReason,
          approvedAt: registration.approvedAt,
          approvedByAdminId: registration.approvedByAdminId,
          checkInStatus: registration.checkInStatus,
          checkedInAt: registration.checkedInAt,
          checkedInByStaffId: registration.checkedInByStaffId,
          attendanceStatus: registration.attendanceStatus,
          attendedAt: registration.attendedAt,
          createdAt: registration.createdAt,
          updatedAt: registration.updatedAt,
        },
      });

      return {
        registration: this.toDomain(created),
        event: {
          id: eventRow.id,
          title: eventRow.title,
          slug: eventRow.slug,
          eventStartDate: new Date(eventRow.eventStartDate),
          eventEndDate: new Date(eventRow.eventEndDate),
          location: eventRow.location,
        },
      };
    });
  }
}
