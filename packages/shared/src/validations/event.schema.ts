import { z } from 'zod';

const booleanPreprocessor = (val: unknown) => {
  if (typeof val === 'string') {
    if (val.toLowerCase() === 'true') return true;
    if (val.toLowerCase() === 'false') return false;
  }
  return val;
};

const emptyStringToNull = (val: unknown) => {
  if (typeof val === 'string') {
    const trimmed = val.trim();
    return trimmed === '' ? null : trimmed;
  }
  return val;
};

const isSafeHttpUrl = (val: string): boolean => {
  try {
    const parsed = new URL(val);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

const OptionalHttpUrlSchema = z.preprocess(
  emptyStringToNull,
  z
    .string()
    .max(500, 'URL maksimal 500 karakter')
    .refine(isSafeHttpUrl, 'URL harus valid dan diawali http:// atau https://')
    .optional()
    .nullable()
);

const OptionalBannerUrlSchema = z.preprocess(
  emptyStringToNull,
  z
    .string()
    .max(500, 'URL banner maksimal 500 karakter')
    .refine(
      (val) => val.startsWith('/uploads/') || isSafeHttpUrl(val),
      'URL banner harus berupa path upload valid atau link http:// / https://'
    )
    .optional()
    .nullable()
);

export const CreateEventSchema = z.object({
  title: z.string().min(3, 'Judul event minimal 3 karakter').max(200, 'Judul event maksimal 200 karakter'),
  description: z.string().min(10, 'Deskripsi minimal 10 karakter'),
  bannerUrl: OptionalBannerUrlSchema,
  eventLink: OptionalHttpUrlSchema,
  isPaid: z.preprocess(booleanPreprocessor, z.boolean().default(false)),
  price: z.coerce.number().min(0, 'Harga tidak boleh negatif').default(0),
  bankName: z.string().optional().nullable(),
  bankAccountNumber: z.string().optional().nullable(),
  bankAccountHolder: z.string().optional().nullable(),
  maxParticipants: z.coerce.number().int().min(0, 'Kapasitas minimal 0 (0 = unlimited)').default(0),
  registrationDeadline: z.coerce.date(),
  eventStartDate: z.coerce.date(),
  eventEndDate: z.coerce.date(),
  location: z.string().min(3, 'Lokasi minimal 3 karakter'),
  attendanceEnabled: z.preprocess(booleanPreprocessor, z.boolean().default(true)),
  isPublished: z.preprocess(booleanPreprocessor, z.boolean().default(false)),
}).refine(data => {
  if (data.isPaid) {
    return Boolean(data.price > 0 && data.bankName && data.bankAccountNumber && data.bankAccountHolder);
  }
  return true;
}, {
  message: 'Event berbayar wajib menyertakan harga > 0 dan informasi rekening lengkap (Bank, No. Rekening, Atas Nama)',
  path: ['bankName'],
}).refine(data => {
  return data.eventEndDate > data.eventStartDate;
}, {
  message: 'Waktu selesai event harus setelah waktu mulai event',
  path: ['eventEndDate'],
}).refine(data => {
  return data.registrationDeadline <= data.eventStartDate;
}, {
  message: 'Batas akhir pendaftaran tidak boleh melewati tanggal mulai event',
  path: ['registrationDeadline'],
});

export const UpdateEventSchema = z.object({
  title: z.string().min(3, 'Judul event minimal 3 karakter').max(200, 'Judul event maksimal 200 karakter').optional(),
  description: z.string().min(10, 'Deskripsi minimal 10 karakter').optional(),
  bannerUrl: OptionalBannerUrlSchema,
  eventLink: OptionalHttpUrlSchema,
  isPaid: z.preprocess(booleanPreprocessor, z.boolean().optional()),
  price: z.coerce.number().min(0, 'Harga tidak boleh negatif').optional(),
  bankName: z.string().optional().nullable(),
  bankAccountNumber: z.string().optional().nullable(),
  bankAccountHolder: z.string().optional().nullable(),
  maxParticipants: z.coerce.number().int().min(0, 'Kapasitas minimal 0 (0 = unlimited)').optional(),
  registrationDeadline: z.coerce.date().optional(),
  eventStartDate: z.coerce.date().optional(),
  eventEndDate: z.coerce.date().optional(),
  location: z.string().min(3, 'Lokasi minimal 3 karakter').optional(),
  attendanceEnabled: z.preprocess(booleanPreprocessor, z.boolean().optional()),
  isPublished: z.preprocess(booleanPreprocessor, z.boolean().optional()),
}).superRefine((data, ctx) => {
  if (data.eventStartDate && data.eventEndDate && data.eventEndDate <= data.eventStartDate) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Waktu selesai event harus setelah waktu mulai event',
      path: ['eventEndDate'],
    });
  }
  if (data.registrationDeadline && data.eventStartDate && data.registrationDeadline > data.eventStartDate) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Batas akhir pendaftaran tidak boleh melewati tanggal mulai event',
      path: ['registrationDeadline'],
    });
  }
  if (data.isPaid === true) {
    const hasPrice = data.price !== undefined && data.price > 0;
    const hasBank = Boolean(data.bankName && data.bankAccountNumber && data.bankAccountHolder);
    if (!hasPrice || !hasBank) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Event berbayar wajib menyertakan harga > 0 dan informasi rekening lengkap (Bank, No. Rekening, Atas Nama)',
        path: ['bankName'],
      });
    }
  }
});

export type CreateEventInput = z.infer<typeof CreateEventSchema>;
export type UpdateEventInput = z.infer<typeof UpdateEventSchema>;
