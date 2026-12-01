import path from 'path';
import fs from 'fs';
import { Request, Response, NextFunction } from 'express';
import { AttendeeRegisterSchema, RegistrationStatus } from 'shared';
import { RegisterAttendeeUseCase, UploadPaymentProofUseCase } from '../use-cases';
import { PrismaRegistrationRepository, PrismaEventRepository, PrismaUserRepository } from '../repositories';
import { EmailService } from '../services';
import { successResponse, errorResponse } from '../utils/responseHelper';
import { RegistrationNotFoundError, UnauthorizedError } from '../domain/errors';
import { RECEIPTS_DIR } from '../middlewares/uploadMiddleware';

export class RegistrationController {
  private static registrationRepository = new PrismaRegistrationRepository();
  private static eventRepository = new PrismaEventRepository();
  private static userRepository = new PrismaUserRepository();
  private static emailService = new EmailService();

  private static registerAttendeeUseCase = new RegisterAttendeeUseCase(
    RegistrationController.registrationRepository,
    RegistrationController.eventRepository,
    RegistrationController.emailService
  );

  private static uploadPaymentProofUseCase = new UploadPaymentProofUseCase(
    RegistrationController.registrationRepository
  );

  public static registerForEvent = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const eventId = req.params.id || req.params.eventId;
      const loggedInUser = req.user;
      let name = req.body.name;
      let email = req.body.email;
      let phone = req.body.phone;
      let userId: string | null = null;

      if (loggedInUser) {
        userId = loggedInUser.userId;
        if (!name || !email || !phone) {
          const user = await RegistrationController.userRepository.findById(userId);
          if (user) {
            name = name || user.name;
            email = email || user.email;
            phone = phone || user.phone || '';
          }
        }
      }

      const validatedAttendee = AttendeeRegisterSchema.parse({ name, email, phone });
      name = validatedAttendee.name;
      email = validatedAttendee.email;
      phone = validatedAttendee.phone;

      let registration = await RegistrationController.registerAttendeeUseCase.execute({
        eventId,
        name,
        email,
        phone,
        userId,
        appUrl: process.env.APP_URL || `${req.protocol}://${req.get('host')}`,
      });

      if (req.file) {
        const paymentProofPath = `/uploads/receipts/${req.file.filename}`;
        registration = await RegistrationController.uploadPaymentProofUseCase.execute({
          registrationIdOrMagicToken: registration.id,
          paymentProofUrl: paymentProofPath,
        });
      }

      successResponse(res, registration, 'Pendaftaran berhasil', 201);
    } catch (err) {
      next(err);
    }
  };

  public static getTicketByMagicToken = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { magicToken } = req.params;
      const registration = await RegistrationController.registrationRepository.findByMagicToken(magicToken);
      if (!registration) {
        throw new RegistrationNotFoundError('Tiket tidak ditemukan');
      }

      const event = await RegistrationController.eventRepository.findById(registration.eventId);
      const safeEvent = event && event.toPublicJSON ? event.toPublicJSON() : event;

      successResponse(res, { registration, event: safeEvent }, 'Detail tiket berhasil diambil', 200);
    } catch (err) {
      next(err);
    }
  };

  public static getMyTickets = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        throw new UnauthorizedError('User belum terautentikasi');
      }

      const registrations = await RegistrationController.registrationRepository.findByUserId(userId);

      const eventIds = [...new Set(registrations.map((r) => r.eventId))];
      const events = await RegistrationController.eventRepository.findByIds(eventIds);
      const eventMap = new Map(events.map((e) => [e.id, e.toPublicJSON ? e.toPublicJSON() : e]));

      const tickets = registrations.map((reg) => ({
        ...reg,
        event: eventMap.get(reg.eventId) || null,
      }));

      successResponse(res, tickets, 'Daftar tiket saya berhasil diambil', 200);
    } catch (err) {
      next(err);
    }
  };

  public static uploadProofByMagicToken = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const { magicToken } = req.params;
      if (!req.file) {
        errorResponse(res, 'File bukti pembayaran wajib diunggah', 400);
        return;
      }

      const existing = await RegistrationController.registrationRepository.findByMagicToken(magicToken);
      if (!existing) {
        fs.unlink(req.file.path, () => {});
        throw new RegistrationNotFoundError('Tiket tidak ditemukan');
      }

      if (
        existing.status !== RegistrationStatus.WAITING_PAYMENT &&
        existing.status !== RegistrationStatus.REJECTED
      ) {
        fs.unlink(req.file.path, () => {});
        errorResponse(
          res,
          `Bukti pembayaran tidak dapat diunggah untuk status saat ini (${existing.status})`,
          400
        );
        return;
      }

      const paymentProofPath = `/uploads/receipts/${req.file.filename}`;
      const updated = await RegistrationController.uploadPaymentProofUseCase.execute({
        registrationIdOrMagicToken: existing.id,
        paymentProofUrl: paymentProofPath,
      });

      successResponse(res, updated, 'Bukti pembayaran berhasil diunggah', 200);
    } catch (err) {
      next(err);
    }
  };

  public static getReceiptByMagicToken = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const { magicToken } = req.params;
      const registration = await RegistrationController.registrationRepository.findByMagicToken(magicToken);
      if (!registration || !registration.paymentProofUrl) {
        throw new RegistrationNotFoundError('Bukti pembayaran tidak ditemukan');
      }

      const safeFilename = path.basename(registration.paymentProofUrl);
      const filePath = path.join(RECEIPTS_DIR, safeFilename);
      if (!fs.existsSync(filePath)) {
        throw new RegistrationNotFoundError('File bukti pembayaran tidak ditemukan di server');
      }

      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Disposition', 'inline');
      res.sendFile(filePath);
    } catch (err) {
      next(err);
    }
  };

  public registerForEvent = RegistrationController.registerForEvent;
  public getTicketByMagicToken = RegistrationController.getTicketByMagicToken;
  public getMyTickets = RegistrationController.getMyTickets;
  public uploadProofByMagicToken = RegistrationController.uploadProofByMagicToken;
  public getReceiptByMagicToken = RegistrationController.getReceiptByMagicToken;
}

export const registrationController = new RegistrationController();
