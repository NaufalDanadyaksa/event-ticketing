import { z } from 'zod';
import { Role } from '../enums';

const PasswordRuleSchema = z
  .string()
  .min(8, 'Password minimal 8 karakter')
  .regex(/[A-Z]/, 'Password harus mengandung minimal 1 huruf besar')
  .regex(/[0-9]/, 'Password harus mengandung minimal 1 angka');

export const AdminCreateUserSchema = z.object({
  name: z.string().min(2, 'Nama minimal 2 karakter').max(100, 'Nama maksimal 100 karakter'),
  email: z.string().email('Format email tidak valid'),
  password: PasswordRuleSchema,
  phone: z.string().max(20, 'Nomor telepon maksimal 20 karakter').optional().nullable(),
  role: z.nativeEnum(Role, { errorMap: () => ({ message: 'Role tidak valid' }) }),
});

export const AdminUpdateUserSchema = z.object({
  name: z.string().min(2, 'Nama minimal 2 karakter').max(100, 'Nama maksimal 100 karakter').optional(),
  email: z.string().email('Format email tidak valid').optional(),
  phone: z.string().max(20, 'Nomor telepon maksimal 20 karakter').optional().nullable(),
  role: z.nativeEnum(Role, { errorMap: () => ({ message: 'Role tidak valid' }) }).optional(),
  password: z.preprocess(
    (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
    PasswordRuleSchema.optional()
  ),
});

export type AdminCreateUserInput = z.infer<typeof AdminCreateUserSchema>;
export type AdminUpdateUserInput = z.infer<typeof AdminUpdateUserSchema>;
