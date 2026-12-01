import {
  AttendanceStatus,
  CheckInStatus,
  RegistrationStatus,
} from 'shared';
import { IEventRepository, IRegistrationRepository } from '../../domain/repositories';

export interface ExportParticipantsCsvDTO {
  eventId?: string;
  status?: RegistrationStatus;
  checkInStatus?: CheckInStatus;
  attendanceStatus?: AttendanceStatus;
  search?: string;
}

export interface ExportParticipantsCsvResult {
  csv: string;
  filename: string;
  count: number;
}

const FORMULA_PREFIXES = ['=', '+', '-', '@', '\t', '\r'];

export class ExportParticipantsCsvUseCase {
  constructor(
    private readonly registrationRepository: IRegistrationRepository,
    private readonly eventRepository: IEventRepository
  ) {}

  private sanitizeCsvCell(value: unknown): string {
    const raw = value === null || value === undefined ? '' : String(value);
    const safe = FORMULA_PREFIXES.some((prefix) => raw.startsWith(prefix))
      ? `'${raw}`
      : raw;
    return `"${safe.replace(/"/g, '""')}"`;
  }

  private formatDate(date: Date | null): string {
    if (!date) return '';
    return date.toISOString();
  }

  public async execute(dto: ExportParticipantsCsvDTO = {}): Promise<ExportParticipantsCsvResult> {
    const registrations = await this.registrationRepository.findAllByEvent(
      dto.eventId,
      dto.status,
      {
        search: dto.search,
        checkInStatus: dto.checkInStatus,
        attendanceStatus: dto.attendanceStatus,
      }
    );

    const uniqueEventIds = Array.from(new Set(registrations.map((r) => r.eventId)));
    const events = uniqueEventIds.length > 0
      ? await this.eventRepository.findByIds(uniqueEventIds)
      : [];
    const eventTitleMap = new Map<string, string>(
      events.map((event) => [event.id, event.title])
    );

    const headers = [
      'No',
      'Kode Tiket',
      'Nama Peserta',
      'Email',
      'No. Telepon',
      'Event',
      'Status Pendaftaran',
      'Status Check-In',
      'Waktu Check-In',
      'Status Absensi',
      'Waktu Absen',
      'Tanggal Daftar',
    ];

    const rows: string[] = [headers.map((h) => this.sanitizeCsvCell(h)).join(',')];

    registrations.forEach((reg, index) => {
      const cells = [
        index + 1,
        reg.ticketCode ?? '',
        reg.name,
        reg.email,
        reg.phone,
        eventTitleMap.get(reg.eventId) ?? '',
        reg.status,
        reg.checkInStatus,
        this.formatDate(reg.checkedInAt),
        reg.attendanceStatus,
        this.formatDate(reg.attendedAt),
        this.formatDate(reg.createdAt),
      ];
      rows.push(cells.map((cell) => this.sanitizeCsvCell(cell)).join(','));
    });

    const csv = `\uFEFF${rows.join('\r\n')}`;
    const dateStamp = new Date().toISOString().slice(0, 10);
    const filename = `peserta-${dateStamp}.csv`;

    return {
      csv,
      filename,
      count: registrations.length,
    };
  }
}
