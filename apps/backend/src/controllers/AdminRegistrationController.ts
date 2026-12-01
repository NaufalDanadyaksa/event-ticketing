import path from 'path';
import fs from 'fs';
import { Request, Response, NextFunction } from 'express';
import { RegistrationStatus, ReviewPaymentSchema } from 'shared';
import { ReviewPaymentUseCase } from '../use-cases';
import { PrismaRegistrationRepository, PrismaEventRepository } from '../repositories';
import { EmailService } from '../services';
import { successResponse } from '../utils/responseHelper';
import { RegistrationNotFoundError, UnauthorizedError } from '../domain/errors';
import { RECEIPTS_DIR } from '../middlewares/uploadMiddleware';

export class AdminRegistrationController {
  private static registrationRepository = new PrismaRegistrationRepository();
  private static eventRepository = new PrismaEventRepository();
  private static emailService = new EmailService();

  private static reviewPaymentUseCase = new ReviewPaymentUseCase(
    AdminRegistrationController.registrationRepository,
    AdminRegistrationController.eventRepository,
    AdminRegistrationController.emailService
  );

  public static listRegistrations = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const eventId = typeof req.query.eventId === 'string' ? req.query.eventId : undefined;
      const status = typeof req.query.status === 'string' ? (req.query.status as RegistrationStatus) : undefined;
      const search = typeof req.query.search === 'string' ? req.query.search : undefined;

      const page = req.query.page ? Math.max(1, parseInt(req.query.page as string, 10)) : 1;
      const limit = req.query.limit ? Math.max(1, parseInt(req.query.limit as string, 10)) : 20;

      const skip = (page - 1) * limit;
      const take = limit;

      const registrations = await AdminRegistrationController.registrationRepository.findAllByEvent(
        eventId,
        status,
        { skip, take, search }
      );

      const eventIds = [...new Set(registrations.map((r) => r.eventId))];
      const events = await AdminRegistrationController.eventRepository.findByIds(eventIds);
      const eventTitleMap = new Map(events.map((e) => [e.id, e.title]));

      const enriched = registrations.map((reg) => ({
        ...reg,
        eventTitle: eventTitleMap.get(reg.eventId) || 'Event',
      }));

      successResponse(res, enriched, 'Daftar pendaftaran berhasil diambil', 200);
    } catch (err) {
      next(err);
    }
  };

  public static reviewPayment = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const adminId = req.user?.userId;
      if (!adminId) {
        throw new UnauthorizedError('User belum terautentikasi');
      }

      const validatedData = ReviewPaymentSchema.parse(req.body);

      const result = await AdminRegistrationController.reviewPaymentUseCase.execute({
        registrationId: id,
        adminId,
        action: validatedData.action,
        rejectionReason: validatedData.rejectionReason,
        appUrl: process.env.APP_URL || `${req.protocol}://${req.get('host')}`,
      });

      const message = `Pembayaran berhasil ${validatedData.action === 'APPROVE' ? 'disetujui' : 'ditolak'}`;
      successResponse(res, result, message, 200);
    } catch (err) {
      next(err);
    }
  };

  public static getRegistrationDetail = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const registration = await AdminRegistrationController.registrationRepository.findById(id);
      if (!registration) {
        throw new RegistrationNotFoundError('Data pendaftaran tidak ditemukan');
      }

      const event = await AdminRegistrationController.eventRepository.findById(registration.eventId);

      successResponse(res, { registration, event }, 'Detail pendaftaran berhasil diambil', 200);
    } catch (err) {
      next(err);
    }
  };

  public static getReceipt = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const registration = await AdminRegistrationController.registrationRepository.findById(id);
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

  public listRegistrations = AdminRegistrationController.listRegistrations;
  public reviewPayment = AdminRegistrationController.reviewPayment;
  public getRegistrationDetail = AdminRegistrationController.getRegistrationDetail;
  public getReceipt = AdminRegistrationController.getReceipt;
}

export const adminRegistrationController = new AdminRegistrationController();
