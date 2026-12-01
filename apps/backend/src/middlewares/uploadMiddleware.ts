import fs from 'fs';
import path from 'path';
import { RequestHandler } from 'express';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';

const ROOT_DIR = process.env.ROOT_DIR || path.resolve(process.cwd());
export const UPLOADS_DIR =
  process.env.UPLOADS_DIR ||
  (fs.existsSync(path.join(ROOT_DIR, 'uploads'))
    ? path.join(ROOT_DIR, 'uploads')
    : path.resolve(process.cwd(), '../../uploads'));
export const RECEIPTS_DIR = path.join(UPLOADS_DIR, 'receipts');
export const BANNERS_DIR = path.join(UPLOADS_DIR, 'banners');

// Ensure upload directories exist
fs.mkdirSync(RECEIPTS_DIR, { recursive: true });
fs.mkdirSync(BANNERS_DIR, { recursive: true });

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'application/pdf'];
const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.pdf'];

const createStorage = (targetDir: string) => {
  return multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, targetDir);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const safeExt = ALLOWED_EXTENSIONS.includes(ext) ? ext : '';
      const uniqueFilename = `${Date.now()}-${uuidv4()}${safeExt}`;
      cb(null, uniqueFilename);
    },
  });
};

const fileFilter: multer.Options['fileFilter'] = (_req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  if (ALLOWED_MIME_TYPES.includes(file.mimetype) && ALLOWED_EXTENSIONS.includes(ext)) {
    cb(null, true);
  } else {
    cb(
      new Error(
        `Tipe file tidak didukung: ${file.mimetype}. Hanya format JPEG, PNG, dan PDF yang diperbolehkan.`
      )
    );
  }
};

function hasValidMagicBytes(filePath: string, ext: string): boolean {
  try {
    const fd = fs.openSync(filePath, 'r');
    const buffer = Buffer.alloc(8);
    const bytesRead = fs.readSync(fd, buffer, 0, 8, 0);
    fs.closeSync(fd);

    if (bytesRead < 4) return false;

    const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    const isPng =
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47;
    const isPdf = bytesRead >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-';

    if (ext === '.jpg' || ext === '.jpeg') return isJpeg;
    if (ext === '.png') return isPng;
    if (ext === '.pdf') return isPdf;
    return false;
  } catch {
    return false;
  }
}

const limits = {
  fileSize: 5 * 1024 * 1024, // 5MB
};

const uploadReceiptFields = multer({
  storage: createStorage(RECEIPTS_DIR),
  fileFilter,
  limits,
}).fields([
  { name: 'paymentProof', maxCount: 1 },
  { name: 'receipt', maxCount: 1 },
]);

export const uploadReceipt: RequestHandler = (req, res, next) => {
  uploadReceiptFields(req, res, (err: any) => {
    if (err) {
      return next(err);
    }
    if (req.files) {
      const files = req.files as Record<string, Express.Multer.File[]>;
      req.file = files?.paymentProof?.[0] || files?.receipt?.[0];
    }
    if (req.file) {
      const ext = path.extname(req.file.filename).toLowerCase();
      if (!hasValidMagicBytes(req.file.path, ext)) {
        fs.unlink(req.file.path, () => {});
        return next(
          new Error(
            'Tipe file tidak didukung: isi file tidak sesuai dengan format JPEG, PNG, atau PDF.'
          )
        );
      }
    }
    next();
  });
};

const uploadBannerSingle = multer({
  storage: createStorage(BANNERS_DIR),
  fileFilter,
  limits,
}).single('banner');

export const uploadBanner: RequestHandler = (req, res, next) => {
  uploadBannerSingle(req, res, (err: any) => {
    if (err) {
      return next(err);
    }
    if (req.file) {
      const ext = path.extname(req.file.filename).toLowerCase();
      if (!hasValidMagicBytes(req.file.path, ext)) {
        fs.unlink(req.file.path, () => {});
        return next(
          new Error(
            'Tipe file tidak didukung: isi file tidak sesuai dengan format JPEG, PNG, atau PDF.'
          )
        );
      }
    }
    next();
  });
};
