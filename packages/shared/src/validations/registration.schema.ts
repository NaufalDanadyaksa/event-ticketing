import { z } from 'zod';
import { AttendanceStatus, CheckInStatus, RegistrationStatus } from '../enums';

export const GuestRegisterSchema = z.object({
  name: z.string().min(2, 'Nama minimal 2 karakter').max(100, 'Nama maksimal 100 karakter'),
  email: z.string().email('Format email tidak valid'),
  phone: z.string().min(8, 'Nomor telepon minimal 8 digit').max(20, 'Nomor telepon maksimal 20 digit'),
});

export const AttendeeRegisterSchema = GuestRegisterSchema;

export const ReviewPaymentSchema = z.object({
  action: z.enum(['APPROVE', 'REJECT']),
  rejectionReason: z.string().optional(),
}).refine(data => {
  if (data.action === 'REJECT') {
    return Boolean(data.rejectionReason && data.rejectionReason.trim().length >= 10);
  }
  return true;
}, {
  message: 'Alasan penolakan wajib diisi minimal 10 karakter saat menolak pembayaran',
  path: ['rejectionReason'],
});

export const StaffCheckInSchema = z.object({
  ticketCode: z.string().min(1, 'Kode tiket wajib diisi'),
});

export const AttendanceVerifySchema = z.object({
  qrPayload: z.string().min(1, 'QR payload wajib ada'),
  magicToken: z.string().uuid('Format token tiket tidak valid').optional(),
  ticketCode: z.string().optional(),
}).refine(data => {
  return Boolean(data.magicToken || data.ticketCode);
}, {
  message: 'Wajib menyertakan magicToken atau ticketCode untuk identifikasi peserta',
  path: ['magicToken'],
});

export const ParticipantFilterSchema = z.object({
  eventId: z.string().uuid('Format eventId tidak valid').optional(),
  status: z.nativeEnum(RegistrationStatus).optional(),
  checkInStatus: z.nativeEnum(CheckInStatus).optional(),
  attendanceStatus: z.nativeEnum(AttendanceStatus).optional(),
  search: z.string().max(100, 'Kata kunci pencarian maksimal 100 karakter').optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(5000).optional(),
});

export type GuestRegisterInput = z.infer<typeof GuestRegisterSchema>;
export type AttendeeRegisterInput = z.infer<typeof AttendeeRegisterSchema>;
export type ReviewPaymentInput = z.infer<typeof ReviewPaymentSchema>;
export type StaffCheckInInput = z.infer<typeof StaffCheckInSchema>;
export type AttendanceVerifyInput = z.infer<typeof AttendanceVerifySchema>;
export type ParticipantFilterInput = z.infer<typeof ParticipantFilterSchema>;
