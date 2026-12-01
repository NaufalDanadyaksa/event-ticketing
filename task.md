# Task Breakdown — Event Ticketing & Dynamic Attendance System

**Status Keseluruhan**: ⏳ Menunggu Perintah Eksekusi Pengguna (Phase 7)  
**Tanggal Dibuat**: 2026-11-18  
**Terakhir Diperbarui**: 2026-12-01  
**Total Fase**: 7 Fase (Phase 0 – Phase 6.1 Selesai; Phase 7 Menunggu Eksekusi)  

> [!IMPORTANT]
> **Execution Freeze**: Semua item di bawah ini hanya boleh dikerjakan setelah pengguna memberikan perintah eksplisit untuk memulai eksekusi (misal: "eksekusi", "mulai coding", "proceed").

---

## Phase 0: Monorepo Bootstrap & Environment Setup

> Tujuan: Menyiapkan struktur monorepo Turborepo + npm workspaces, konfigurasi TypeScript base, dan environment file.

- [x] **0.1** Inisialisasi `package.json` root dengan konfigurasi `workspaces: ["apps/*", "packages/*"]`
- [x] **0.2** Buat `turbo.json` dengan pipeline:
  - `build` → dependsOn: `^build`
  - `dev` → persistent: true
  - `lint` → dependsOn: `^lint`
  - `type-check` → dependsOn: `^build`
- [x] **0.3** Buat `tsconfig.base.json` sebagai base konfigurasi TypeScript yang diextend semua packages:
  ```json
  {
    "compilerOptions": {
      "strict": true,
      "esModuleInterop": true,
      "skipLibCheck": true,
      "moduleResolution": "bundler",
      "target": "ES2022"
    }
  }
  ```
- [x] **0.4** Buat `.gitignore` root (node_modules, dist, .env, uploads/)
- [x] **0.5** Buat `.env.example` di root dan `apps/backend/`
  ```env
  DATABASE_URL="mysql://root:password@localhost:3306/event_ticketing"
  JWT_SECRET="your-super-secret-jwt-key-min-32-chars"
  JWT_EXPIRES_IN="1h"
  SMTP_HOST="smtp.example.com"
  SMTP_PORT=587
  SMTP_USER="email@example.com"
  SMTP_PASS="email-password"
  SMTP_FROM="Ticket System <noreply@example.com>"
  APP_URL="http://localhost:5173"
  BACKEND_URL="http://localhost:3000"
  PORT=3000
  ```
- [x] **0.6** Pastikan direktori dasar monorepo terbentuk: `apps/backend/`, `apps/frontend/`, `packages/shared/`
- [x] **0.7** Jalankan `npm install` di root untuk inisialisasi workspace

**Verifikasi**: `ls apps/ packages/` menampilkan struktur yang benar. [SELESAI]

---

## Phase 1: Shared Package (`packages/shared`)

> Tujuan: Menjadi **Single Source of Truth** untuk semua tipe TypeScript, enum status, dan skema validasi Zod yang digunakan bersama antara backend dan frontend.

### 1.A Setup Package

- [x] **1.1** Buat `packages/shared/package.json`:
  ```json
  {
    "name": "shared",
    "version": "1.0.0",
    "main": "./dist/index.js",
    "types": "./dist/index.d.ts",
    "scripts": {
      "build": "tsc",
      "type-check": "tsc --noEmit"
    }
  }
  ```
- [x] **1.2** Buat `packages/shared/tsconfig.json` yang extend `../../tsconfig.base.json`
- [x] **1.3** Install dependency shared: `zod@^3.x`

### 1.B Enum & Konstanta

- [x] **1.4** Buat `packages/shared/src/enums/index.ts` yang mendefinisikan:
  - `Role`: `ADMIN | STAFF | USER`
  - `RegistrationStatus`: `WAITING_PAYMENT | PAYMENT_SUBMITTED | CONFIRMED | REJECTED | CANCELLED`
  - `CheckInStatus`: `NOT_CHECKED_IN | CHECKED_IN`
  - `AttendanceStatus`: `ABSENT | ATTENDED`

### 1.C TypeScript Interfaces & DTOs

- [x] **1.5** Buat `packages/shared/src/types/user.types.ts`:
  - `IUser`: `{ id, email, name, phone?, role, createdAt, updatedAt }`
  - `IAuthResponse`: `{ accessToken: string; user: IUser }`
  - `IUserProfile`: Public-safe user object
- [x] **1.6** Buat `packages/shared/src/types/event.types.ts`:
  - `IEvent`: Semua kolom event termasuk `isPaid`, `price`, `bankName`, dll.
  - `IEventListItem`: Versi ringkas untuk daftar (title, slug, date, price, registeredCount)
  - `IEventAvailability`: `{ available: boolean; quota: number; registered: number; deadlinePassed: boolean }`
- [x] **1.7** Buat `packages/shared/src/types/registration.types.ts`:
  - `IRegistration`: Full object pendaftaran
  - `ITicketDetail`: Objek untuk halaman tiket digital (merge event + registration data)
  - `IRegistrationListItem`: Untuk dashboard admin (payment review)
- [x] **1.8** Buat `packages/shared/src/types/attendance.types.ts`:
  - `IAttendanceTokenPayload`: `{ eventId: string; step: number; sig: string }`
  - `ILiveAttendanceToken`: Response dari API proyektor
  - `IAttendanceVerifyResult`: Result dari proses verify absensi

### 1.D Zod Validation Schemas

- [x] **1.9** Buat `packages/shared/src/validations/auth.schema.ts`:
  - `RegisterUserSchema`: name, email (email format), password (min 8, 1 huruf besar, 1 angka), phone (optional)
  - `LoginSchema`: email, password
- [x] **1.10** Buat `packages/shared/src/validations/event.schema.ts`:
  - `CreateEventSchema`: Validasi semua field event termasuk:
    - `price` min 0 jika isPaid=true
    - `bankName/bankAccountNumber/bankAccountHolder` required jika isPaid=true
    - `eventEndDate` harus setelah `eventStartDate`
    - `registrationDeadline` harus sebelum `eventStartDate`
    - `maxParticipants` min 0 (0 = unlimited)
  - `UpdateEventSchema`: Partial dari CreateEventSchema
- [x] **1.11** Buat `packages/shared/src/validations/registration.schema.ts`:
  - `GuestRegisterSchema`: name (required), email (email format), phone (required)
  - `ReviewPaymentSchema`: `action: "APPROVE" | "REJECT"`, `rejectionReason` (required jika REJECT, min 10 char)
  - `StaffCheckInSchema`: `ticketCode` (string, non-empty)
  - `AttendanceVerifySchema`: `qrPayload` (string), `magicToken` (optional uuid), `ticketCode` (optional)

### 1.E Re-export Index

- [x] **1.12** Buat `packages/shared/src/index.ts` yang re-export semua dari enums, types, validations
- [x] **1.13** Build shared package: `npm run build -w packages/shared`
- [x] **1.14** Verifikasi: `dist/` terbentuk dengan `index.js` dan `index.d.ts`

**Verifikasi Phase 1**: `cd packages/shared && npm run type-check` tanpa error. [SELESAI]

---

## Phase 2: Database Schema & Prisma Migration

> Tujuan: Mendefinisikan skema database MySQL dengan Prisma, menjalankan migrasi, dan memverifikasi skema.

### 2.A Setup Backend & Prisma

- [x] **2.1** Buat `apps/backend/package.json` dengan semua dependencies backend
- [x] **2.2** Buat `apps/backend/tsconfig.json` yang extend base config
- [x] **2.3** Install semua backend dependencies (express, @prisma/client, jsonwebtoken, bcrypt, nodemailer, multer, qrcode, uuid, cors, express-rate-limit, dotenv)
- [x] **2.4** Install backend devDependencies (prisma, tsx, semua @types/*)
- [x] **2.5** Buat `apps/backend/.env` dari template `.env.example`
- [x] **2.6** Inisialisasi Prisma: `npx prisma init --datasource-provider mysql`

### 2.B Skema Prisma

- [x] **2.7** Tulis `apps/backend/prisma/schema.prisma` lengkap mencakup:
  - **Enums**: `Role`, `RegistrationStatus`, `CheckInStatus`, `AttendanceStatus`
  - **Model User**: id (uuid), email (unique), passwordHash, name, phone?, role, createdAt, updatedAt
    - Relasi: `registrations`, `eventsCreated` (AdminEvents), `checkInsPerformed` (StaffCheckIns)
  - **Model Event**: Semua field termasuk `attendanceSecret`, `isPublished`, `maxParticipants`
    - Index pada `slug`, `createdById`
  - **Model Registration**: Semua field termasuk `ticketCode` (unique), `magicToken` (unique, default uuid)
    - Index pada `eventId`, `email`, `ticketCode`, `magicToken`
    - Relasi `checkedInByStaff` → User via `StaffCheckIns`
- [x] **2.8** Jalankan migrasi pertama:
  ```bash
  cd apps/backend && npx prisma migrate dev --name init_event_ticketing_schema
  ```
- [x] **2.9** Generate Prisma Client: `npx prisma generate`
- [x] **2.10** Verifikasi koneksi database dengan Prisma Studio: `npx prisma studio`
- [x] **2.11** Buat seed script `apps/backend/prisma/seed.ts`:
  - Buat 1 akun Admin default: `admin@event.com` / password: `Admin123!`
  - Buat 1 akun Staff: `staff@event.com` / password: `Staff123!`
  - Buat 1 event contoh (gratis) + 1 event contoh (berbayar)
- [x] **2.12** Jalankan seed: `npx prisma db seed`

**Verifikasi Phase 2**: Buka Prisma Studio, pastikan tabel `User`, `Event`, `Registration` terbentuk dengan benar dan data seed tersedia. [SELESAI]

---

## Phase 3: Backend Domain & Application Layer

> Tujuan: Membangun inti bisnis aplikasi (entitas domain, interface repository, use cases) yang bebas dari ketergantungan framework eksternal.

### 3.A Infrastructure Setup

- [x] **3.1** Buat `apps/backend/src/infrastructure/prisma.ts` — Prisma Client singleton dengan lazy instantiation
- [x] **3.2** Buat `apps/backend/src/utils/responseHelper.ts`:
  ```typescript
  export const successResponse = (data?: any, message?: string) => ({ success: true, message, data });
  export const errorResponse = (message: string, errors?: any) => ({ success: false, message, errors });
  ```
- [x] **3.3** Buat `apps/backend/src/utils/ticketCodeGenerator.ts`:
  ```typescript
  // Format: EVT-YYYYMM-XXXXXX (6 karakter alphanumeric uppercase)
  export const generateTicketCode = (): string => { ... }
  ```
- [x] **3.4** Buat `apps/backend/src/utils/slugGenerator.ts`: Konversi judul event ke slug URL-friendly
- [x] **3.5** Buat `apps/backend/src/utils/attendanceSecretGenerator.ts`:
  ```typescript
  import { randomBytes } from 'crypto';
  export const generateAttendanceSecret = () => randomBytes(32).toString('hex');
  ```

### 3.B Domain Entities (Murni TypeScript, No Framework)

- [x] **3.6** Buat `apps/backend/src/domain/entities/User.ts` — Interface atau class entitas User
- [x] **3.7** Buat `apps/backend/src/domain/entities/Event.ts` — Interface atau class entitas Event
  - Method bisnis: `isRegistrationOpen()`, `hasAvailableSlots(currentCount: number)`, `isActive()`
- [x] **3.8** Buat `apps/backend/src/domain/entities/Registration.ts` — Interface atau class entitas Registration
  - Method bisnis: `isConfirmed()`, `hasCheckedIn()`, `hasAttended()`

### 3.C Domain Errors

- [x] **3.9** Buat `apps/backend/src/domain/errors/DomainErrors.ts`:
  - `EventNotFoundError`
  - `RegistrationDeadlinePassedError`
  - `EventQuotaFullError`
  - `RegistrationNotFoundError`
  - `TicketAlreadyCheckedInError`
  - `TicketNotConfirmedError`
  - `AttendanceAlreadyRecordedError`
  - `NotCheckedInError`
  - `InvalidAttendanceTokenError`
  - `UserAlreadyRegisteredError`
  - `DuplicateEmailError`

### 3.D Interface Repositories (Abstraksi Domain)

- [x] **3.10** Buat `apps/backend/src/domain/repositories/IUserRepository.ts`:
  ```typescript
  interface IUserRepository {
    findById(id: string): Promise<User | null>;
    findByEmail(email: string): Promise<User | null>;
    create(data: CreateUserDTO): Promise<User>;
  }
  ```
- [x] **3.11** Buat `apps/backend/src/domain/repositories/IEventRepository.ts`:
  ```typescript
  interface IEventRepository {
    findAll(params: EventListParams): Promise<{ events: Event[]; total: number }>;
    findById(id: string): Promise<Event | null>;
    findBySlug(slug: string): Promise<Event | null>;
    create(data: CreateEventDTO): Promise<Event>;
    update(id: string, data: Partial<CreateEventDTO>): Promise<Event>;
    countRegistrations(eventId: string): Promise<number>;
  }
  ```
- [x] **3.12** Buat `apps/backend/src/domain/repositories/IRegistrationRepository.ts`:
  ```typescript
  interface IRegistrationRepository {
    findById(id: string): Promise<Registration | null>;
    findByTicketCode(code: string): Promise<Registration | null>;
    findByMagicToken(token: string): Promise<Registration | null>;
    findByUserId(userId: string): Promise<Registration[]>;
    findAllByEvent(eventId: string, filters?: RegistrationFilters): Promise<{ items: Registration[]; total: number }>;
    create(data: CreateRegistrationDTO): Promise<Registration>;
    update(id: string, data: Partial<Registration>): Promise<Registration>;
    existsByEmailAndEvent(email: string, eventId: string): Promise<boolean>;
  }
  ```

### 3.E Concrete Prisma Repositories (Interface Adapters)

- [x] **3.13** Buat `apps/backend/src/repositories/PrismaUserRepository.ts` — Implementasi `IUserRepository` menggunakan Prisma
- [x] **3.14** Buat `apps/backend/src/repositories/PrismaEventRepository.ts` — Implementasi `IEventRepository` menggunakan Prisma
  - `findAll()` harus support pagination (`skip`, `take`) dan filter (`search`, `isPublished`)
- [x] **3.15** Buat `apps/backend/src/repositories/PrismaRegistrationRepository.ts` — Implementasi `IRegistrationRepository`
  - `findAllByEvent()` harus support filter `status` dan pagination

### 3.F Services (Infrastructure)

- [x] **3.16** Buat `apps/backend/src/services/qr/AttendanceTokenEngine.ts` (sesuai spesifikasi algoritma Section 6 implementation_plan):
  - `generateToken(eventId, secret)` → `{ qrPayload, expiresInMs, timeStep }`
  - `verifyToken(qrPayload, secret)` → `boolean`
  - `getCurrentTimeStep()` → `number`
- [x] **3.17** Buat `apps/backend/src/services/qr/QRGenerator.ts`:
  - `generateQRCodeDataURL(text: string)` → `Promise<string>` (Base64 PNG data URL)
  - Digunakan untuk generate QR code tiket di dalam email HTML
- [x] **3.18** Buat `apps/backend/src/services/email/templates/ticket.template.ts`:
  - Fungsi `generateTicketEmailHTML(data: TicketEmailData)` → HTML string yang responsif
  - Menerima: eventTitle, eventDate, eventLocation, attendeeName, ticketCode, qrCodeDataURL, magicToken, status
  - Merender kartu tiket visual dengan embedded QR code, detail event, dan tombol CTA magic link
- [x] **3.19** Buat `apps/backend/src/services/email/EmailService.ts`:
  - Konfigurasi Nodemailer transporter (SMTP dari env)
  - `sendTicketEmail(to: string, data: TicketEmailData)` → `Promise<void>`
  - Panggil `generateTicketEmailHTML()` + kirim via Nodemailer

### 3.G Use Cases — Auth

- [x] **3.20** Buat `apps/backend/src/use-cases/auth/RegisterUserUseCase.ts`:
  - Input: `{ name, email, password, phone? }`
  - Business rules: cek duplikat email via `IUserRepository.findByEmail()`
  - Hash password dengan bcrypt (salt rounds: 12)
  - Create user via `IUserRepository.create()`
  - Output: User object (tanpa passwordHash)
- [x] **3.21** Buat `apps/backend/src/use-cases/auth/LoginUserUseCase.ts`:
  - Input: `{ email, password }`
  - Business rules: cek user exist, compare password bcrypt, generate JWT
  - JWT payload: `{ userId, email, role, iat, exp }`
  - Output: `{ accessToken, user }`

### 3.H Use Cases — Events

- [x] **3.22** Buat `apps/backend/src/use-cases/events/CreateEventUseCase.ts`:
  - Input: `CreateEventDTO` + `createdById: string`
  - Business rules: generate unique slug, generate `attendanceSecret` (crypto.randomBytes)
  - Validasi: jika `isPaid=true`, field bank wajib ada
  - Output: Event object
- [x] **3.23** Buat `apps/backend/src/use-cases/events/UpdateEventUseCase.ts`:
  - Input: `eventId: string`, `updateData: Partial<CreateEventDTO>`
  - Business rules: cek event exist, update slug jika title berubah
  - Output: Event object
- [x] **3.24** Buat `apps/backend/src/use-cases/events/ListEventsUseCase.ts`:
  - Input: pagination + search params
  - Hanya return event dengan `isPublished=true`
  - Sertakan `registeredCount` per event
  - Output: paginated list
- [x] **3.25** Buat `apps/backend/src/use-cases/events/GetEventDetailUseCase.ts`:
  - Input: `slug: string`
  - Return event detail + `registeredCount` + availability info
  - Hitung kuota tersisa: `maxParticipants - registeredCount`
  - Output: `IEventDetail`

### 3.I Use Cases — Registrations

- [x] **3.26** Buat `apps/backend/src/use-cases/registrations/RegisterAttendeeUseCase.ts`:
  - Input: `eventId`, `name`, `email`, `phone`, `userId?` (null jika guest), `paymentProofPath?`
  - Business rules (dalam urutan):
    1. Cek event exist
    2. Cek registration deadline belum lewat
    3. Cek kuota masih tersedia (jika `maxParticipants > 0`)
    4. Cek tidak ada pendaftaran duplikat dengan email yang sama di event ini
    5. Generate `ticketCode` unik (format `EVT-YYYYMM-ALPHANUM`)
    6. Tentukan `status`:
       - `CONFIRMED` jika event gratis (`isPaid=false`)
       - `PAYMENT_SUBMITTED` jika event berbayar dan ada bukti bayar
       - `WAITING_PAYMENT` jika event berbayar dan belum ada bukti bayar
    7. Simpan Registration ke database
    8. Jika `status === CONFIRMED`: panggil `EmailService.sendTicketEmail()`
  - Output: `{ registration, emailSent: boolean }`

- [x] **3.27** Buat `apps/backend/src/use-cases/registrations/UploadPaymentProofUseCase.ts`:
  - Input: `registrationId`, `filePath: string`
  - Business rules: cek registration exist, status harus `WAITING_PAYMENT` atau `REJECTED`
  - Update: `status = PAYMENT_SUBMITTED`, `paymentProofUrl = filePath`, clear `rejectionReason`
  - Output: Updated Registration

- [x] **3.28** Buat `apps/backend/src/use-cases/registrations/ReviewPaymentUseCase.ts`:
  - Input: `registrationId`, `action: "APPROVE" | "REJECT"`, `rejectionReason?: string`, `adminId: string`
  - Business rules: cek registration exist, status harus `PAYMENT_SUBMITTED`
  - Jika `APPROVE`:
    - Update: `status = CONFIRMED`, `approvedAt = now()`, `approvedByAdminId`
    - Kirim email tiket via `EmailService.sendTicketEmail()`
  - Jika `REJECT`:
    - Update: `status = REJECTED`, `rejectionReason`
  - Output: Updated Registration

### 3.J Use Cases — Staff Gate Check-In

- [x] **3.29** Buat `apps/backend/src/use-cases/staff/VerifyGateCheckInUseCase.ts`:
  - Input: `ticketCode: string`, `staffId: string`
  - Business rules:
    1. Cari registrasi by `ticketCode` — throw `RegistrationNotFoundError` jika tidak ada
    2. Cek status `CONFIRMED` — throw `TicketNotConfirmedError` jika belum konfirmasi
    3. Cek `checkInStatus !== CHECKED_IN` — throw `TicketAlreadyCheckedInError` jika sudah
    4. Update: `checkInStatus = CHECKED_IN`, `checkedInAt = now()`, `checkedInByStaffId = staffId`
  - Output: `{ registration, attendeeName, eventTitle }`

### 3.K Use Cases — Dynamic Attendance

- [x] **3.30** Buat `apps/backend/src/use-cases/attendance/GetLiveAttendanceTokenUseCase.ts`:
  - Input: `eventId: string`
  - Business rules: cek event exist dan `attendanceEnabled=true`
  - Panggil `AttendanceTokenEngine.generateToken(eventId, event.attendanceSecret)`
  - Output: `{ qrPayload, expiresInMs, timeStep }`

- [x] **3.31** Buat `apps/backend/src/use-cases/attendance/VerifyDynamicAttendanceUseCase.ts`:
  - Input: `qrPayload: string`, identifier: `{ magicToken?: string; ticketCode?: string; userId?: string }`
  - Business rules:
    1. Decode `qrPayload` untuk mendapatkan `eventId`
    2. Ambil event dari database untuk mendapatkan `attendanceSecret`
    3. Verifikasi token dengan `AttendanceTokenEngine.verifyToken()` — throw `InvalidAttendanceTokenError` jika gagal
    4. Temukan registrasi (via magicToken atau ticketCode atau userId+eventId)
    5. Cek status `CONFIRMED` — throw `TicketNotConfirmedError`
    6. Cek `checkInStatus === CHECKED_IN` — throw `NotCheckedInError`
    7. Cek `attendanceStatus !== ATTENDED` — throw `AttendanceAlreadyRecordedError`
    8. Update: `attendanceStatus = ATTENDED`, `attendedAt = now()`
  - Output: `{ attendeeName, attendedAt }`

**Verifikasi Phase 3**: `npm run type-check -w apps/backend` tanpa error. Semua use case terimplementasi dan memiliki penanganan error yang sesuai. [SELESAI]

---

## Phase 4: Backend Delivery Layer (Controllers, Routes, Middleware)

> Tujuan: Menyambungkan HTTP layer (Express) ke use cases. Controller bertanggung jawab validasi request, pemanggilan use case, dan formatting response.

### 4.A Middlewares

- [x] **4.1** Buat `apps/backend/src/middlewares/errorHandler.ts` — Global Express error handler:
  - Tangkap semua Domain Errors dan petakan ke HTTP status code yang sesuai
  - Tangkap Zod `ZodError` dan format ke response `400` dengan daftar field errors
  - Fallback ke `500 Internal Server Error` untuk error tidak terduga
  - Pastikan tidak ada stack trace yang di-expose di production
- [x] **4.2** Buat `apps/backend/src/middlewares/authMiddleware.ts`:
  - Baca `Authorization: Bearer <token>` header
  - Verifikasi JWT dengan `jwt.verify()`
  - Attach decoded payload ke `req.user`
  - Return `401` jika token tidak ada atau invalid
- [x] **4.3** Buat `apps/backend/src/middlewares/roleGuard.ts`:
  - Factory function: `roleGuard(...allowedRoles: Role[])` → Express middleware
  - Cek `req.user.role` apakah termasuk dalam `allowedRoles`
  - Return `403` jika tidak memiliki hak akses
- [x] **4.4** Buat `apps/backend/src/middlewares/uploadMiddleware.ts` (Multer):
  - Konfigurasi storage: `diskStorage` ke folder `uploads/receipts/` dan `uploads/banners/`
  - Filter file: hanya izinkan `image/jpeg`, `image/png`, `application/pdf`
  - Batas ukuran file: 5MB
  - Ekspor: `uploadReceipt` (single field `paymentProof`), `uploadBanner` (single field `banner`)

### 4.B Controllers

- [x] **4.5** Buat `apps/backend/src/controllers/AuthController.ts`:
  - `register(req, res)`: Validasi body dengan `RegisterUserSchema`, panggil `RegisterUserUseCase`, return `201`
  - `login(req, res)`: Validasi body dengan `LoginSchema`, panggil `LoginUserUseCase`, return `200`
  - `getProfile(req, res)`: Protected, return `req.user` data dari DB (via `IUserRepository.findById`)

- [x] **4.6** Buat `apps/backend/src/controllers/EventController.ts` (Public):
  - `listEvents(req, res)`: Query params: `page`, `limit`, `search`. Panggil `ListEventsUseCase`
  - `getEventDetail(req, res)`: Params: `slug`. Panggil `GetEventDetailUseCase`

- [x] **4.7** Buat `apps/backend/src/controllers/AdminEventController.ts` (Admin only):
  - `createEvent(req, res)`: Validasi `CreateEventSchema`, handle banner upload (Multer), panggil `CreateEventUseCase`
  - `updateEvent(req, res)`: Validasi `UpdateEventSchema`, panggil `UpdateEventUseCase`
  - `listAllEvents(req, res)`: Daftar semua event termasuk draft (isPublished=false)
  - `togglePublish(req, res)`: Toggle `isPublished` event

- [x] **4.8** Buat `apps/backend/src/controllers/RegistrationController.ts` (Public + User):
  - `registerForEvent(req, res)`:
    - Handle multipart form data dengan `uploadReceipt` middleware
    - Jika user login: ambil name/email/phone dari `req.user` (tapi boleh override)
    - Jika guest: wajib ada name, email, phone dari body (validasi `GuestRegisterSchema`)
    - Panggil `RegisterAttendeeUseCase`
  - `getTicketByMagicToken(req, res)`: Public, params: `magicToken`. Return `ITicketDetail`
  - `getMyTickets(req, res)`: Protected (USER), return semua tiket milik `req.user.id`

- [x] **4.9** Buat `apps/backend/src/controllers/AdminRegistrationController.ts` (Admin only):
  - `listRegistrations(req, res)`: Query: `eventId`, `status`, `page`, `limit`
  - `reviewPayment(req, res)`: Body: `{ action, rejectionReason? }`, validasi `ReviewPaymentSchema`, panggil `ReviewPaymentUseCase`
  - `getRegistrationDetail(req, res)`: Params: `id`. Detail lengkap satu pendaftar

- [x] **4.10** Buat `apps/backend/src/controllers/StaffController.ts` (Staff + Admin):
  - `checkIn(req, res)`: Validasi `StaffCheckInSchema`, panggil `VerifyGateCheckInUseCase`

- [x] **4.11** Buat `apps/backend/src/controllers/AttendanceController.ts`:
  - `getLiveToken(req, res)`: Protected (Admin), params: `eventId`. Panggil `GetLiveAttendanceTokenUseCase`
  - `verifyAttendance(req, res)`: Public (via magic token), validasi `AttendanceVerifySchema`, panggil `VerifyDynamicAttendanceUseCase`

### 4.C Routes

- [x] **4.12** Buat `apps/backend/src/routes/auth.routes.ts`:
  ```
  POST   /api/auth/register
  POST   /api/auth/login
  GET    /api/auth/me        [authMiddleware]
  ```

- [x] **4.13** Buat `apps/backend/src/routes/event.routes.ts`:
  ```
  GET    /api/events            (public list, isPublished=true only)
  GET    /api/events/:slug      (public detail)
  ```

- [x] **4.14** Buat `apps/backend/src/routes/registration.routes.ts`:
  ```
  POST   /api/events/:id/register        [uploadReceipt middleware]
  GET    /api/tickets/view/:magicToken   (public)
  GET    /api/users/me/tickets           [authMiddleware]
  ```

- [x] **4.15** Buat `apps/backend/src/routes/admin.routes.ts`:
  ```
  GET    /api/admin/events               [authMiddleware, roleGuard(ADMIN)]
  POST   /api/admin/events               [authMiddleware, roleGuard(ADMIN), uploadBanner]
  PUT    /api/admin/events/:id           [authMiddleware, roleGuard(ADMIN), uploadBanner]
  PATCH  /api/admin/events/:id/publish   [authMiddleware, roleGuard(ADMIN)]
  GET    /api/admin/registrations        [authMiddleware, roleGuard(ADMIN)]
  GET    /api/admin/registrations/:id    [authMiddleware, roleGuard(ADMIN)]
  PATCH  /api/admin/registrations/:id/review [authMiddleware, roleGuard(ADMIN)]
  ```

- [x] **4.16** Buat `apps/backend/src/routes/staff.routes.ts`:
  ```
  POST   /api/staff/check-in   [authMiddleware, roleGuard(STAFF, ADMIN)]
  ```

- [x] **4.17** Buat `apps/backend/src/routes/attendance.routes.ts`:
  ```
  GET    /api/events/:id/live-attendance-token  [authMiddleware, roleGuard(ADMIN)]
  POST   /api/attendance/verify                 (public, identifikasi via magicToken/ticketCode)
  ```

### 4.D Express App Setup

- [x] **4.18** Buat `apps/backend/src/routes/index.ts` — Agregasi semua router:
  ```typescript
  router.use('/auth', authRouter);
  router.use('/events', eventRouter);
  // dst...
  ```
- [x] **4.19** Buat `apps/backend/src/index.ts` (Express entry point):
  - Setup CORS (origin dari `APP_URL` env)
  - `express.json()` + `express.urlencoded()`
  - Static file serving untuk `/uploads` folder
  - Rate limiting dengan `express-rate-limit` (100 req/15 menit per IP)
  - Mount semua routes di `/api`
  - Pasang global `errorHandler` middleware di akhir
  - `app.listen(PORT)`
- [x] **4.20** Tambahkan scripts di `apps/backend/package.json`:
  - `"dev": "tsx watch src/index.ts"`
  - `"build": "tsc"`
  - `"start": "node dist/index.js"`

**Verifikasi Phase 4**:
- `npm run dev -w apps/backend` server berjalan tanpa error
- Test endpoint dengan Postman/curl:
  - `POST /api/auth/register` → 201
  - `POST /api/auth/login` → 200 + token
  - `GET /api/events` → 200 + array event
  - `POST /api/admin/events` (dengan token admin) → 201
  - Semua unauthorized request → 401/403
[SELESAI & TERVERIFIKASI]

---

## Phase 4.1: Backend Optimization & Security Hardening (N+1 Query, Security & Best Practices)

> Tujuan: Menghilangkan N+1 query pada event listing dan user tickets, mengamankan HMAC secret agar tidak bocor ke publik, mengamankan transaksi kuota dari race condition, serta menormalisasi path uploads.

### 4.1.A Domain & Repositories

- [x] **4.1.1** Perbarui `apps/backend/src/domain/entities/Event.ts`:
  - Tambahkan method `toPublicJSON()`: mengembalikan seluruh data event publik dan **menghapus secara mutlak** properti sensitif `attendanceSecret`.
- [x] **4.1.2** Perbarui `apps/backend/src/domain/repositories/IEventRepository.ts`:
  - Tambahkan kontrak `findAllWithCount(filters?: FindEventsFilter): Promise<{ event: Event; registeredCount: number }[]>`
  - Tambahkan kontrak `findByIds(ids: string[]): Promise<Event[]>`
- [x] **4.1.3** Perbarui `apps/backend/src/repositories/PrismaEventRepository.ts`:
  - Implementasikan `findAllWithCount`: menggunakan satu query Prisma `findMany` dengan `_count: { select: { registrations: { where: { status: { in: [CONFIRMED, PAYMENT_SUBMITTED] } } } } }`
  - Implementasikan `findByIds`: menggunakan query Prisma `findMany({ where: { id: { in: ids } } })`

### 4.1.B Use Cases & Concurrency

- [x] **4.1.4** Perbarui `apps/backend/src/use-cases/events/ListEventsUseCase.ts`:
  - Ganti pemanggilan `findAll` + loop `countRegistrations` dengan pemanggilan tunggal `findAllWithCount(filters)`.
  - Eliminasi N+1 query (dari N+1 query menjadi 1 query SQL agregasi).
- [x] **4.1.5** Perbarui `apps/backend/src/use-cases/events/GetEventDetailUseCase.ts`:
  - Pastikan output menggunakan representasi aman tanpa mengekspos `attendanceSecret`.
- [x] **4.1.6** Perbarui `apps/backend/src/use-cases/registrations/RegisterAttendeeUseCase.ts`:
  - Lindungi alur pengecekan kuota dan persistensi registrasi dengan transaksi database atomik agar kebal dari race condition overbooking.

### 4.1.C Controllers & Infrastructure

- [x] **4.1.7** Perbarui `apps/backend/src/controllers/EventController.ts`:
  - Sanitasi response detail event agar `attendanceSecret` tidak pernah terkirim ke klien publik.
- [x] **4.1.8** Perbarui `apps/backend/src/controllers/RegistrationController.ts`:
  - Pada `getMyTickets`: ganti loop `findById` dengan batch retrieval `eventRepository.findByIds(uniqueEventIds)`.
  - Eliminasi N+1 query tiket user (dari N+1 query menjadi 2 query).
- [x] **4.1.9** Perbarui `apps/backend/src/middlewares/uploadMiddleware.ts` & `apps/backend/src/index.ts`:
  - Normalisasi penentuan folder `uploads` menggunakan resolver direktori berbasis root absolut monorepo atau fallback `process.env.UPLOADS_DIR`.

### 4.1.D Verification

- [x] **4.1.10** Verifikasi & Pengujian:
  - Jalankan `npm run type-check -w apps/backend` (wajib 0 error).
  - Jalankan skrip tes integrasi:
    - Verifikasi `GET /api/events/:slug` tidak mengandung `attendanceSecret`.
    - Verifikasi `GET /api/events` berjalan cepat dalam 1 query.
    - Verifikasi `GET /api/users/me/tickets` berjalan dalam query batch.
[SELESAI & TERVERIFIKASI]

---

---

## Phase 5: Frontend — React + Vite + Tailwind

> Tujuan: Membangun antarmuka web responsif mencakup portal publik, dashboard admin, scanner gate staff, layar proyektor absensi, dan halaman tiket digital peserta.

### 5.A Setup Frontend Project

- [x] **5.1** Inisialisasi Vite + React + TypeScript: `npm create vite@latest apps/frontend -- --template react-ts`
- [x] **5.2** Install Tailwind CSS: `npm install -D tailwindcss postcss autoprefixer`
- [x] **5.3** Setup Tailwind config (`tailwind.config.ts`) dengan content paths
- [x] **5.4** Install dependencies frontend:
  ```
  react-router-dom, axios, zustand, qrcode.react, html5-qrcode, shared (workspace:*)
  ```
- [x] **5.5** Buat `apps/frontend/src/services/api/apiClient.ts` — Axios instance:
  - Base URL dari env (`VITE_API_URL`)
  - Request interceptor: attach `Authorization: Bearer <token>` dari Zustand store
  - Response interceptor: tangkap `401` → clear auth state → redirect ke `/login`

### 5.B Auth State Management

- [x] **5.6** Buat `apps/frontend/src/store/authStore.ts` (Zustand):
  - State: `{ user: IUser | null; accessToken: string | null; isAuthenticated: boolean }`
  - Actions: `login(token, user)`, `logout()`, `setUser(user)`
  - Persistence: `localStorage` via Zustand persist middleware
- [x] **5.7** Buat `apps/frontend/src/hooks/useAuth.ts`:
  - Wrapper di atas authStore + API calls auth
  - Methods: `login(email, password)`, `register(data)`, `logout()`, `fetchProfile()`

### 5.C API Service Layer

- [x] **5.8** Buat `apps/frontend/src/services/api/auth.api.ts`: `register()`, `login()`, `getProfile()`
- [x] **5.9** Buat `apps/frontend/src/services/api/events.api.ts`: `listEvents()`, `getEventBySlug()`
- [x] **5.10** Buat `apps/frontend/src/services/api/registrations.api.ts`: `registerForEvent(FormData)`, `getTicketByMagicToken()`, `getMyTickets()`
- [x] **5.11** Buat `apps/frontend/src/services/api/admin.api.ts`: `createEvent()`, `updateEvent()`, `listAdminEvents()`, `togglePublish()`, `listRegistrations()`, `reviewPayment()`, `getLiveAttendanceToken()`
- [x] **5.12** Buat `apps/frontend/src/services/api/staff.api.ts`: `checkIn(ticketCode)`
- [x] **5.13** Buat `apps/frontend/src/services/api/attendance.api.ts`: `verifyAttendance(payload)`

### 5.D Reusable Components

- [x] **5.14** Buat UI primitives di `src/components/ui/`:
  - `Button.tsx`: Variants (primary, secondary, danger, ghost), loading state
  - `Input.tsx`: Label, error message, controlled input
  - `Badge.tsx`: Status badge (CONFIRMED=hijau, PAYMENT_SUBMITTED=kuning, REJECTED=merah, dll.)
  - `Modal.tsx`: Generic modal dengan overlay dan close button
  - `Spinner.tsx`: Loading indicator
  - `Card.tsx`: Container card dengan shadow

- [x] **5.15** Buat `src/components/QRScanner.tsx`:
  - Wrapper `html5-qrcode` untuk scanning kamera
  - Props: `onScan(result: string)`, `onError(err: string)`, `facingMode: "environment" | "user"`
  - Request permission kamera saat mount
  - Stop camera saat unmount (cleanup)

- [x] **5.16** Buat `src/components/QRCodeDisplay.tsx`:
  - Gunakan `qrcode.react` untuk render QR sebagai SVG/Canvas
  - Props: `value: string`, `size: number`, `level: "L" | "M" | "Q" | "H"`

- [x] **5.17** Buat `src/components/TicketCard.tsx`:
  - Tampilkan kartu tiket visual (kode tiket, nama, event, tanggal, status badge)
  - Props: `ticket: ITicketDetail`

- [x] **5.18** Buat `src/components/EventCard.tsx`:
  - Card event untuk halaman daftar (banner, judul, tanggal, harga, kuota)
  - Props: `event: IEventListItem`

- [x] **5.19** Buat `src/components/AttendanceTimer.tsx`:
  - Progress bar countdown animasi (10 detik → 0 detik → reset)
  - Props: `expiresInMs: number`, `onExpire: () => void` (trigger fetch token baru)
  - Menggunakan CSS transition / requestAnimationFrame

### 5.E Layouts & Routing

- [x] **5.20** Buat `src/layouts/PublicLayout.tsx`: Navbar dengan login/register button, footer
- [x] **5.21** Buat `src/layouts/AdminLayout.tsx`: Sidebar navigasi Admin (Events, Registrations), logout button
- [x] **5.22** Buat `src/layouts/StaffLayout.tsx`: Navbar minimal untuk halaman staff scanner
- [x] **5.23** Buat `src/App.tsx` — React Router DOM setup:
  ```
  / → PublicLayout > HomePage
  /events/:slug → PublicLayout > EventDetailPage
  /events/:id/register → PublicLayout > RegisterPage
  /login → LoginPage
  /register → RegisterAccountPage
  /tickets/:magicToken → DigitalTicketPage (public)
  /my-tickets → PrivateRoute(USER) > MyTicketsPage
  /admin → PrivateRoute(ADMIN) > AdminLayout
    /admin/events → EventListPage
    /admin/events/new → EventFormPage
    /admin/events/:id/edit → EventFormPage
    /admin/payments → PaymentReviewPage
    /admin/events/:id/live-attendance → VenuePresenterPage
  /staff/gate-scanner → PrivateRoute(STAFF,ADMIN) > StaffLayout > GateScannerPage
  ```
- [x] **5.24** Buat komponen `PrivateRoute.tsx` — Redirect ke `/login` jika belum auth atau role tidak sesuai

### 5.F Halaman Publik

- [x] **5.25** Buat `src/pages/public/HomePage.tsx`:
  - Panggil `listEvents()`, tampilkan grid `EventCard`
  - Pagination sederhana
  - Search bar filter event
  - Skeleton loading state

- [x] **5.26** Buat `src/pages/public/EventDetailPage.tsx`:
  - Fetch detail event by slug
  - Tampilkan: banner, deskripsi, jadwal, lokasi, harga, info pembayaran (jika paid), sisa kuota
  - Tombol "Daftar Sekarang" → navigate ke `/events/:id/register`
  - Handle: deadline lewat, kuota penuh (disable tombol + pesan)

- [x] **5.27** Buat `src/pages/public/RegisterPage.tsx`:
  - Jika user login: form auto-fill dari profil (nama, email, phone), boleh edit
  - Jika guest: form wajib isi nama, email, phone
  - Jika event berbayar: tampilkan info rekening + field upload bukti transfer (input file)
  - Preview bukti transfer sebelum submit
  - Submit via `registerForEvent()` dengan FormData
  - Success: tampilkan pesan + link ke halaman tiket digital (magicToken)
  - Error handling: kuota penuh, deadline lewat, email sudah terdaftar

### 5.G Halaman Auth

- [x] **5.28** Buat `src/pages/auth/LoginPage.tsx`:
  - Form email + password dengan validasi Zod
  - Panggil `useAuth().login()`
  - Redirect ke halaman asal atau `/my-tickets` setelah login
  - Link ke halaman daftar akun

- [x] **5.29** Buat `src/pages/auth/RegisterAccountPage.tsx`:
  - Form: nama, email, password, konfirmasi password, phone (optional)
  - Validasi Zod di sisi client
  - Auto-login setelah daftar sukses

### 5.H Halaman Peserta

- [x] **5.30** Buat `src/pages/attendee/MyTicketsPage.tsx` (Hanya User login):
  - Daftar tiket user dengan status masing-masing
  - Tiap tiket ada tombol "Lihat Tiket Digital" → ke `/tickets/:magicToken`

- [x] **5.31** Buat `src/pages/attendee/DigitalTicketPage.tsx` (Publik via Magic Link):
  - Fetch detail tiket by `magicToken`
  - Tampilkan `TicketCard` dengan semua detail
  - Render QR Code tiket (nilai: `ticketCode`) menggunakan `QRCodeDisplay`
  - **Conditional Buttons**:
    - Jika `status !== CONFIRMED`: tampilkan banner "Tiket belum dikonfirmasi"
    - Jika `checkInStatus === NOT_CHECKED_IN`: tampilkan badge "Belum Check-in"
    - Jika `attendanceEnabled && checkInStatus === CHECKED_IN && attendanceStatus === ABSENT`:
      → Tampilkan tombol aktif **"Scan Absensi Acara"** (buka modal scanner)
    - Jika `attendanceStatus === ATTENDED`: tampilkan badge "Sudah Absen"
  - Modal Scanner Absensi:
    - Aktifkan `QRScanner` component (kamera belakang)
    - Saat QR terbaca: POST ke `/api/attendance/verify`
    - Feedback:
      - Sukses: tampilkan overlay hijau "Absensi Berhasil!" + tutup modal
      - Gagal (expired): tampilkan "QR kedaluwarsa, scan ulang layar"
      - Gagal (belum gate check-in): tampilkan "Hubungi staff di pintu masuk"

### 5.I Halaman Admin

- [x] **5.32** Buat `src/pages/admin/EventListPage.tsx`:
  - Tabel daftar semua event (termasuk draft)
  - Kolom: judul, tanggal, harga, kuota, status publish, jumlah pendaftar
  - Tombol: Edit, Toggle Publish, Lihat Proyektor Absensi

- [x] **5.33** Buat `src/pages/admin/EventFormPage.tsx` (Create & Edit):
  - Form lengkap untuk membuat/mengedit event:
    - Judul, Deskripsi (textarea), Upload banner (preview)
    - Toggle isPaid → kondisional tampilkan field harga dan rekening bank
    - Kapasitas (0 = unlimited)
    - Date pickers: Deadline Registrasi, Tanggal Mulai, Tanggal Selesai
    - Lokasi
    - Toggle Absensi Aktif, Toggle Publish
  - Validasi penuh di sisi client sebelum submit
  - Mode: Create (POST) atau Edit (PUT) berdasarkan ada/tidaknya param `:id`

- [x] **5.34** Buat `src/pages/admin/PaymentReviewPage.tsx`:
  - Filter by event + filter by status (PAYMENT_SUBMITTED, CONFIRMED, REJECTED)
  - Tabel pendaftar dengan: nama, email, event, tanggal daftar, status, link bukti bayar
  - Tombol Approve (hijau) / Reject (merah) per baris
  - Modal reject: input alasan penolakan (required, min 10 karakter)
  - Konfirmasi sebelum approve (agar tidak salah klik)
  - Auto-refresh setelah action sukses

- [x] **5.35** Buat `src/pages/admin/VenuePresenterPage.tsx`:
  - Route: `/admin/events/:id/live-attendance`
  - Layout full-screen (tombol fullscreen toggle)
  - Polling tiap 5 detik ke `getLiveAttendanceToken(eventId)`
  - Render `QRCodeDisplay` dengan nilai `qrPayload` terbaru
  - Tampilkan `AttendanceTimer` countdown (expiresInMs dari API)
  - Tampilkan counter "X Peserta Telah Hadir" (data dari `listRegistrations` filter ATTENDED)
  - Background gelap untuk kontras QR code di proyektor

### 5.J Halaman Staff

- [x] **5.36** Buat `src/pages/staff/GateScannerPage.tsx`:
  - `QRScanner` component aktif (kamera belakang)
  - Setiap QR scan berhasil:
    - POST ke `/api/staff/check-in`
    - Tampilkan result card dengan nama peserta + event
    - Feedback visual:
      - Hijau animasi: "Selamat Datang [Nama]!"
      - Oranye: "Tiket sudah digunakan pada [jam]"
      - Merah: "Tiket tidak valid atau belum dikonfirmasi"
    - Auto-reset kamera scan setelah 3 detik untuk siap scan berikutnya
  - Input manual field (fallback untuk QR tidak terbaca):
    - Input teks ticketCode + tombol submit
  - Counter: "X dari Y peserta telah check-in"

**Verifikasi Phase 5**:
- `npm run dev -w apps/frontend` berjalan di `localhost:5173`
- Test semua halaman publik dapat diakses tanpa auth
- Test login → redirect ke halaman yang sesuai berdasarkan role
- Test alur registrasi (guest dan user login)
- Test scan QR di halaman staff (simulasi ticketCode valid)
- Test halaman proyektor: QR berubah setiap 10 detik
[SELESAI & TERVERIFIKASI]

---

## Phase 5.2: Bug Fixing (Banner, Print Layout, Registration Latency & Upload Field)

> Tujuan: Memperbaiki 5 bug teknis yang dilaporkan pengguna (loading banner/logo event, layout cetak tiket, latensi pendaftaran lambat, dan error unexpected field saat upload bukti transfer).

### 5.2.A Banner Event & Image Loading (Bug 1 & 2)

- [x] **5.2.1** Buat utilitas terpusat `apps/frontend/src/utils/imageUrl.ts`:
  - Normalisasi path relatif `/uploads/...` ke backend URL (`http://localhost:3000`)
  - Penanganan URL absolut (`http://`, `https://`, `data:`) dan string kosong/null
- [x] **5.2.2** Perbarui `apps/frontend/vite.config.ts`:
  - Tambahkan konfigurasi proxy `/uploads` mengarah ke backend `http://localhost:3000`
- [x] **5.2.3** Perbarui `apps/frontend/src/components/EventCard.tsx`:
  - Gunakan `getImageUrl(event.bannerUrl)` pada tag gambar banner
- [x] **5.2.4** Perbarui `apps/frontend/src/pages/public/EventDetailPage.tsx`:
  - Gunakan `getImageUrl(event.bannerUrl)` pada hero image banner
- [x] **5.2.5** Perbarui `apps/frontend/src/pages/admin/EventListPage.tsx`:
  - Gunakan `getImageUrl(event.bannerUrl)` pada thumbnail tabel event
- [x] **5.2.6** Perbarui `apps/frontend/src/pages/admin/EventFormPage.tsx`:
  - Gunakan `getImageUrl` pada preview banner mode edit
- [x] **5.2.7** Refactor `apps/frontend/src/pages/admin/PaymentReviewPage.tsx`:
  - Gunakan utilitas `getImageUrl` terpusat menggantikan fungsi lokal

### 5.2.B Cetak Tiket Digital (Bug 3)

- [x] **5.2.8** Perbarui `apps/frontend/src/layouts/PublicLayout.tsx`:
  - Tambahkan class `print:hidden` pada `<header>` dan `<footer>` agar tidak mengotori cetakan tiket
- [x] **5.2.9** Perbarui `apps/frontend/src/pages/attendee/DigitalTicketPage.tsx`:
  - Tampilkan Gate Check-in QR Code secara eksplisit pada layout cetak tiket
  - Sembunyikan tombol navigasi, refresh, tombol cetak, kamera scanner, dan status instruksi venue saat dicetak (`print:hidden`)
- [x] **5.2.10** Tambahkan styling cetak ramah printer di `apps/frontend/src/index.css`:
  - Aturan `@media print` dengan background putih bersih, hilangkan efek bayangan (shadow), dan `page-break-inside: avoid`

### 5.2.C Latensi Pendaftaran & Asynchronous Email (Bug 4)

- [x] **5.2.11** Perbarui `apps/backend/src/use-cases/registrations/RegisterAttendeeUseCase.ts`:
  - Ubah pemanggilan `sendTicketEmail` menjadi proses background asynchronous (non-blocking) agar respon HTTP kembali seketika (< 50ms)
- [x] **5.2.12** Perbarui `apps/backend/src/use-cases/registrations/ReviewPaymentUseCase.ts`:
  - Ubah pemanggilan `sendTicketEmail` saat approval menjadi asynchronous non-blocking
- [x] **5.2.13** Perbarui `apps/backend/src/services/email/EmailService.ts`:
  - Tambahkan timeout konfigurasi pada transport Nodemailer (`connectionTimeout`, `greetingTimeout`, `socketTimeout`) agar tidak menggantung tanpa batas

### 5.2.D Unexpected Field pada Upload Bukti Transfer (Bug 5)

- [x] **5.2.14** Perbarui `apps/frontend/src/pages/public/RegisterPage.tsx`:
  - Ubah FormData append key dari `'receipt'` menjadi `'paymentProof'` agar sesuai dengan kontrak backend
- [x] **5.2.15** Perbarui `apps/backend/src/middlewares/uploadMiddleware.ts`:
  - Buat `uploadReceipt` toleran terhadap kedua field name (`paymentProof` dan `receipt`) menggunakan `multer.fields` dan normalisasi `req.file`

### 5.2.E Verifikasi & Kualitas

- [x] **5.2.16** Jalankan `npm run type-check -w apps/backend` (wajib 0 error)
- [x] **5.2.17** Jalankan `npm run type-check -w apps/frontend` (wajib 0 error)
- [x] **5.2.18** Jalankan `npm run build -w apps/frontend` untuk memverifikasi build produksi
[SELESAI & TERVERIFIKASI]

---

## Phase 5.3: Conditional Ticket Generation (Pending Payment Approval)

> Tujuan: Memastikan tiket dan kode tiket (`ticketCode`) HANYA diterbitkan ketika status pembayaran telah terkonfirmasi (`CONFIRMED`). Pada event berbayar yang masih `WAITING_PAYMENT` atau `PAYMENT_SUBMITTED`, tiket belum digenerate dan QR Code tidak boleh aktif.

### 5.3.A Shared Models & Types (packages/shared)

- [x] **5.3.1** Perbarui `packages/shared/src/types/registration.types.ts`:
  - Ubah `ticketCode` menjadi `string | null` pada interface `IRegistration`, `ITicketDetail`, dan `IRegistrationListItem`
- [x] **5.3.2** Re-build `packages/shared`:
  - Jalankan `npm run build -w packages/shared` dan verifikasi `dist/` ter-update

### 5.3.B Database Schema & Migration (Prisma MySQL)

- [x] **5.3.3** Perbarui `apps/backend/prisma/schema.prisma`:
  - Ubah definisi kolom `ticketCode String? @unique` pada model `Registration` agar nullable di database
- [x] **5.3.4** Jalankan migrasi Prisma dan regenerasi client:
  - Jalankan `npx prisma migrate dev --name make_ticket_code_nullable` dan `npx prisma generate` di `apps/backend`

### 5.3.C Backend Domain & Application Layer (Entities, Use Cases, Repositories)

- [x] **5.3.5** Perbarui `apps/backend/src/domain/entities/Registration.ts`:
  - Ubah properti `ticketCode?: string | null`
  - Perbarui method `approvePayment(adminId: string, generatedTicketCode?: string)` untuk menyetel `ticketCode` saat disetujui
- [x] **5.3.6** Perbarui `apps/backend/src/use-cases/registrations/RegisterAttendeeUseCase.ts`:
  - Jika event gratis (`!event.isPaid`), generate `ticketCode` langsung (`status = CONFIRMED`)
  - Jika event berbayar (`event.isPaid`), jangan generate `ticketCode` (`ticketCode = null`, `status = WAITING_PAYMENT`)
- [x] **5.3.7** Perbarui `apps/backend/src/use-cases/registrations/ReviewPaymentUseCase.ts`:
  - Saat admin menyetujui pembayaran (`action === 'APPROVE'`), baru generate tiket resmi `generateTicketCode()` dan set ke registrasi
  - Kirim email tiket e-tiket resmi bersama QR Code yang baru diterbitkan
- [x] **5.3.8** Perbarui `apps/backend/src/repositories/PrismaRegistrationRepository.ts`:
  - Pastikan mapping `ticketCode: model.ticketCode ?? null` berjalan aman saat create, update, dan find

### 5.3.D Backend Delivery Mechanism (Controllers)

- [x] **5.3.9** Perbarui `apps/backend/src/controllers/RegistrationController.ts` & `AdminRegistrationController.ts`:
  - Pastikan payload JSON response mendukung `ticketCode: string | null`

### 5.3.E Frontend Presentation & State (Components & Pages)

- [x] **5.3.10** Perbarui `apps/frontend/src/components/TicketCard.tsx`:
  - Dukung prop `ticketCode?: string | null`. Jika null, tampilkan placeholder `MENUNGGU KONFIRMASI ADMIN`
- [x] **5.3.11** Perbarui `apps/frontend/src/pages/public/RegisterPage.tsx`:
  - Pada layar pendaftaran sukses, sembunyikan kode tiket jika status pendaftaran bukan `CONFIRMED`
  - Tampilkan banner status: "Tiket dan QR Code akan diterbitkan otomatis setelah bukti transfer diverifikasi oleh admin"
- [x] **5.3.12** Perbarui `apps/frontend/src/pages/attendee/DigitalTicketPage.tsx`:
  - Sembunyikan QR Code check-in gerbang jika status belum `CONFIRMED` / `ticketCode` masih `null`
  - Nonaktifkan tombol cetak tiket dan ganti dengan pemberitahuan status verifikasi
- [x] **5.3.13** Perbarui `apps/frontend/src/pages/attendee/MyTicketsPage.tsx`:
  - Tampilkan badge "Menunggu Pembayaran / Verifikasi" alih-alih nomor tiket belum terbit

### 5.3.F Verifikasi & Kualitas

- [x] **5.3.14** Jalankan `npm run type-check -w packages/shared` (0 error)
- [x] **5.3.15** Jalankan `npm run type-check -w apps/backend` (0 error)
- [x] **5.3.16** Jalankan `npm run type-check -w apps/frontend` (0 error)
- [x] **5.3.17** Jalankan `npm run build -w apps/frontend` (build produksi sukses)
[SELESAI & TERVERIFIKASI]

---

## Phase 6: Integration, Testing & Verification

> Tujuan: Verifikasi end-to-end semua alur kerja kritis, penanganan edge cases, dan kesiapan deployment.

### 6.A End-to-End Workflow Testing

- [x] **6.1** **Alur Event Gratis (Guest)**:
  1. Guest buka `/events/:slug`
  2. Klik "Daftar Sekarang"
  3. Isi nama, email, phone
  4. Submit → dapat response sukses
  5. Cek email: tiket HTML dengan QR code masuk
  6. Buka magic link → halaman tiket terbuka tanpa login
  7. Verifikasi semua data benar di halaman tiket

- [x] **6.2** **Alur Event Berbayar (User login)**:
  1. User login → profil auto-fill
  2. Upload bukti transfer → status `PAYMENT_SUBMITTED`
  3. Admin login → lihat di Payment Review
  4. Admin approve → email tiket terkirim ke user
  5. User buka `/my-tickets` → tiket status `CONFIRMED`

- [x] **6.3** **Alur Reject Pembayaran**:
  1. Admin reject dengan alasan
  2. User dapat notifikasi (cek di dashboard jika ada halaman status)
  3. User upload ulang bukti → status kembali `PAYMENT_SUBMITTED`

- [x] **6.4** **Alur Gate Check-In**:
  1. Staff login → buka `/staff/gate-scanner`
  2. Scan QR code tiket peserta (status CONFIRMED)
  3. Verifikasi: response sukses, nama peserta tampil
  4. Scan ulang tiket yang sama → response sudah check-in

- [x] **6.5** **Alur Absensi Dinamis**:
  1. Admin buka `/admin/events/:id/live-attendance` di layar proyektor
  2. QR code tampil dan berganti setiap 10 detik
  3. Peserta (sudah check-in) buka magic link di HP
  4. Klik "Scan Absensi" → kamera aktif
  5. Arahkan ke layar proyektor → scan berhasil
  6. Tampil feedback Absensi Berhasil
  7. Coba scan lagi → dapat pesan "sudah tercatat"

### 6.B Edge Case Testing

- [x] **6.6** Daftar event dengan email yang sudah terdaftar → error 400 (`UserAlreadyRegisteredError`) / daftar akun duplikat → error 409 (`DuplicateEmailError`)
- [x] **6.7** Daftar event setelah deadline → error 400 "Batas waktu pendaftaran event telah berakhir"
- [x] **6.8** Daftar event saat kuota penuh → error 400 "Kuota pendaftaran event telah penuh"
- [x] **6.9** Scan QR attendance yang sudah expired (> 15 detik) → error 400 "QR Code sudah kedaluwarsa, silakan scan ulang layar"
- [x] **6.10** Scan QR attendance oleh peserta yang belum gate check-in → error 400 (`NotCheckedInError`)
- [x] **6.11** Upload file bukti bayar > 5MB → error 400 "Ukuran file melebihi batas maksimal 5MB"
- [x] **6.12** Upload file bukan gambar/PDF (misal `.exe`) → error 400 "Tipe file tidak didukung"
- [x] **6.13** Akses `/admin/*` tanpa token → 401 Unauthorized
- [x] **6.14** Akses `/admin/*` dengan token STAFF → 403 Forbidden
- [x] **6.15** Magic link dengan token tidak valid → 404 Tiket tidak ditemukan

### 6.C Build & Type-Check Verification

- [x] **6.16** `npm run type-check` di root → 0 TypeScript errors
- [x] **6.17** `npm run build` di root → semua packages build sukses
- [x] **6.18** `npm run lint` di root → selesai tanpa error (catatan: belum ada script `lint` pada workspace individual)
- [x] **6.19** Pastikan `dist/` directory terbentuk dengan benar di `apps/backend` dan `apps/frontend`

### 6.D Security Checklist

- [x] **6.20** Verifikasi `attendanceSecret` tidak pernah muncul dalam response API
- [x] **6.21** Verifikasi `passwordHash` tidak pernah muncul dalam response API
- [x] **6.22** Verifikasi semua endpoint admin dan staff memerlukan token + role yang benar
- [x] **6.23** Verifikasi upload path di luar direktori webroot (tidak bisa diakses langsung via browser tanpa route `/uploads`)
- [x] **6.24** Verifikasi rate limiting aktif (coba > 100 request dalam 15 menit → HTTP 429)
[SELESAI & TERVERIFIKASI]

---

## Phase 6.1: Security Hardening & Bug Fixes

> Tujuan: Menutup 4 celah keamanan (JWT config terpusat, proteksi file bukti transfer, validasi magic-bytes anti-XSS upload, proteksi draft event) dan memperbaiki 5 bug fungsional/konkurensi (atomic quota transaction, upload bukti bayar susulan, `eventTitle` & state approve di PaymentReviewPage, update slug, dan time-window absensi).

### 6.1.A Shared Models, Schemas & Types (`packages/shared`)

- [x] **6.1.1** Perbarui `packages/shared/src/validations/registration.schema.ts`:
  - Ekspor `AttendeeRegisterSchema` untuk validasi konsisten input `name`, `email`, `phone` baik untuk Guest maupun User yang login
- [x] **6.1.2** Perbarui `packages/shared/src/validations/event.schema.ts`:
  - Tambahkan validasi `.superRefine()` pada `UpdateEventSchema` jika field terkait tanggal atau `isPaid`/rekening bank diubah bersamaan
- [x] **6.1.3** Build `packages/shared`: `npm run build -w packages/shared`

### 6.1.B Database Schema & Migration (Prisma MySQL)

- [x] **6.1.4** Tidak ada perubahan tabel Prisma (verifikasi skema tetap sinkron dengan migrasi terakhir `20261201102623_make_ticket_code_nullable`)

### 6.1.C Backend Domain & Application Layer (`apps/backend`)

- [x] **6.1.5** Buat `apps/backend/src/infrastructure/config/jwt.ts`:
  - Helper terpusat `getJwtConfig()` yang membaca `JWT_SECRET` (fail-fast error jika unset di production, atau dev secret tunggal yang konsisten di non-production) dan `JWT_EXPIRES_IN`
- [x] **6.1.6** Perbarui `apps/backend/src/use-cases/auth/LoginUserUseCase.ts` & `RegisterUserUseCase.ts`:
  - Gunakan `getJwtConfig()` untuk signing token dan durasi kedaluwarsa (`JWT_EXPIRES_IN`)
- [x] **6.1.7** Perbarui `apps/backend/src/use-cases/events/GetEventDetailUseCase.ts`:
  - Tolak akses publik pada event draft (`!event.isPublished`) dengan melempar `EventNotFoundError` (opsi parameter `allowDraft?: boolean` jika dipakai internal admin)
- [x] **6.1.8** Perbarui `apps/backend/src/use-cases/events/UpdateEventUseCase.ts`:
  - Perbarui `slug` secara unik bila `title` event berubah (cek tabrakan slug)
  - Bersihkan field bank bila `isPaid` diubah ke `false`
- [x] **6.1.9** Perbarui `apps/backend/src/use-cases/registrations/RegisterAttendeeUseCase.ts` & `PrismaRegistrationRepository.ts`:
  - Bungkus proses cek `isPublished`, cek kuota, cek email duplikat, dan penyimpanan registrasi ke dalam transaksi database atomik (`prisma.$transaction`) dengan *row lock* (`SELECT ... FOR UPDATE` pada baris `Event`) agar kebal terhadap race condition overbooking
- [x] **6.1.10** Perbarui `apps/backend/src/use-cases/attendance/VerifyDynamicAttendanceUseCase.ts`:
  - Tambahkan validasi jadwal event (`now >= eventStartDate - 2 jam` dan `now <= eventEndDate + 2 jam`) dan status `isPublished` sebelum mencatat absensi

### 6.1.D Backend Delivery Mechanism (Controllers, Routes, Middlewares)

- [x] **6.1.11** Perbarui `apps/backend/src/middlewares/authMiddleware.ts`:
  - Gunakan `getJwtConfig()` agar 100% konsisten dengan `LoginUserUseCase` & `RegisterUserUseCase`
- [x] **6.1.12** Perbarui `apps/backend/src/middlewares/uploadMiddleware.ts`:
  - Tambahkan validasi ketat whitelist ekstensi file (`.jpg`, `.jpeg`, `.png`, `.pdf`)
  - Tambahkan verifikasi *magic bytes* file yang diunggah (JPEG `FF D8 FF`, PNG `89 50 4E 47`, PDF `%PDF-`) setelah upload dan hapus file otomatis bila isi biner tidak sesuai (mencegah Stored XSS `.html`/`.svg` spoofing)
- [x] **6.1.13** Perbarui `apps/backend/src/index.ts`:
  - Batasi `express.static` hanya untuk `/uploads/banners` dengan header `X-Content-Type-Options: nosniff`
  - Hapus ekspos publik atas `/uploads/receipts`
- [x] **6.1.14** Perbarui `apps/backend/src/controllers/AdminRegistrationController.ts` & `admin.routes.ts`:
  - Di `listRegistrations`: lakukan batch lookup `eventRepository.findByIds()` dan sertakan `eventTitle` sesuai kontrak `IRegistrationListItem`
  - Tambah endpoint `GET /api/admin/registrations/:id/receipt` `[authMiddleware, roleGuard(Role.ADMIN)]` untuk mengirim file bukti transfer dengan `X-Content-Type-Options: nosniff`
- [x] **6.1.15** Perbarui `apps/backend/src/controllers/RegistrationController.ts` & `registration.routes.ts`:
  - Validasi input `name`, `email`, `phone` dengan `AttendeeRegisterSchema` untuk user login maupun guest
  - Tambah endpoint `POST /api/tickets/view/:magicToken/payment-proof` `[uploadReceipt]` yang memanggil `UploadPaymentProofUseCase` (untuk peserta `WAITING_PAYMENT` atau `REJECTED`)
  - Tambah endpoint `GET /api/tickets/view/:magicToken/receipt` agar peserta pemilik magic link dapat melihat bukti bayarnya secara aman
- [x] **6.1.16** Perbarui `apps/backend/src/controllers/EventController.ts`:
  - Pastikan `getEventDetail` hanya mengembalikan event yang sudah `isPublished`

### 6.1.E Frontend Presentation & State (`apps/frontend`)

- [x] **6.1.17** Perbarui `apps/frontend/src/services/api/registrations.api.ts` & `admin.api.ts`:
  - Tambah `uploadPaymentProof(magicToken, formData)` di `registrations.api.ts`
  - Tambah helper URL / fetch terautentikasi untuk preview receipt admin di `admin.api.ts`
- [x] **6.1.18** Perbarui `apps/frontend/src/pages/admin/PaymentReviewPage.tsx`:
  - Perbarui state `ticketCode` dari `res.data?.ticketCode` saat `handleApprove` sukses agar kode tiket langsung tampil tanpa refresh
  - Muat preview bukti bayar melalui endpoint terautentikasi `/api/admin/registrations/:id/receipt` (Blob URL dengan Bearer token)
- [x] **6.1.19** Perbarui `apps/frontend/src/pages/attendee/DigitalTicketPage.tsx`:
  - Tampilkan form unggah bukti bayar susulan/ulang apabila status pendaftaran `WAITING_PAYMENT` atau `REJECTED` (memanggil `uploadPaymentProof`)
- [x] **6.1.20** Perbarui `apps/frontend/src/pages/admin/EventFormPage.tsx`:
  - Pastikan preview & mode edit mengambil data event via endpoint admin (bukan endpoint publik yang memblokir event draft)

### 6.1.F Integration, Testing & Verification

- [x] **6.1.21** Jalankan `npm run type-check` dan `npm run build` di root monorepo (0 error)
- [x] **6.1.22** Jalankan skrip verifikasi integrasi & keamanan baru:
  - Test *race condition* 5 request paralel pada event kuota 1 (tepat 1 berhasil, 4 gagal)
  - Test `/uploads/receipts/*` tidak bisa diakses publik tanpa auth, dan `/api/admin/registrations/:id/receipt` hanya bisa diakses `ADMIN`
  - Test upload file `.html` spoofed sebagai `image/png` ditolak `400`
  - Test draft event ditolak pada endpoint publik & pendaftaran
  - Test `GET /api/admin/registrations` mengembalikan `eventTitle`
  - Test upload bukti susulan via magic token berhasil mengubah status ke `PAYMENT_SUBMITTED`
[SELESAI & TERVERIFIKASI]

---

## Phase 7: Revisi & Fitur Baru (Laporan & Export Peserta, Event Start Gate, Master Data User, & Opsi Input Link)

> Tujuan: Mengimplementasikan 4 permintaan revisi: (1) Laporan & Export CSV peserta (pendaftar, check-in, absen) untuk Admin, (2) Kewajiban Admin memulai event (`isStarted`) sebelum peserta dapat check-in dan absensi beserta alert 1 jam sebelum acara dimulai, (3) Master Data User (CRUD Admin/Staff/User), dan (4) Opsi input link (tautan acara `eventLink` serta pilihan link URL pada banner event).

### Phase 7.1: Shared Models, Schemas & Types (`packages/shared`)

- [x] **7.1.1** Perbarui `packages/shared/src/types/event.types.ts`:
  - Tambahkan field `eventLink?: string | null;`, `isStarted: boolean;`, `startedAt?: Date | string | null;`, `endedAt?: Date | string | null;` pada interface `IEvent` dan `IEventListItem`
- [x] **7.1.2** Perbarui `packages/shared/src/types/registration.types.ts`:
  - Tambahkan interface `IRegistrationStats`:
    ```typescript
    export interface IRegistrationStats {
      total: number;
      confirmed: number;
      waitingPayment: number;
      paymentSubmitted: number;
      rejected: number;
      cancelled: number;
      checkedIn: number;
      notCheckedIn: number;
      attended: number;
      absent: number;
    }
    ```
- [x] **7.1.3** Perbarui `packages/shared/src/types/user.types.ts`:
  - Tambahkan interface `IUserStats`: `{ total: number; admin: number; staff: number; user: number }`
  - Tambahkan interface `IAdminUserListResponse`: `{ users: IUser[]; total: number; page: number; limit: number; stats: IUserStats }`
- [x] **7.1.4** Perbarui `packages/shared/src/validations/event.schema.ts`:
  - Buat validator helper URL aman (`http://` atau `https://` saja, menolak `javascript:`/`data:` XSS) dan preprocessor empty-string ke `null`
  - Tambahkan field opsional `eventLink` ke `CreateEventSchema` dan `UpdateEventSchema`
  - Perbarui validasi `bannerUrl` agar menerima path internal `/uploads/...`, URL eksternal `http(s)://...`, atau `null` (saat banner dihapus)
- [x] **7.1.5** Perbarui `packages/shared/src/validations/registration.schema.ts`:
  - Tambahkan `ParticipantFilterSchema` untuk memvalidasi query filter laporan & export peserta (`eventId?`, `status?`, `checkInStatus?`, `attendanceStatus?`, `search?`, `page?`, `limit?`)
- [x] **7.1.6** Buat `packages/shared/src/validations/user.schema.ts` dan re-export di `packages/shared/src/validations/index.ts` serta `packages/shared/src/index.ts`:
  - `AdminCreateUserSchema`: `name` (min 2, max 100), `email` (email valid), `password` (min 8, minimal 1 huruf besar & 1 angka), `phone` (optional/nullable), `role` (`z.nativeEnum(Role)`)
  - `AdminUpdateUserSchema`: `name?`, `email?`, `phone?`, `role?`, dan `password?` (opsional; jika tidak kosong maka wajib memenuhi aturan kekuatan password)
- [x] **7.1.7** Build & verifikasi `packages/shared`:
  - Jalankan `npm run type-check -w packages/shared` dan `npm run build -w packages/shared`

### Phase 7.2: Database Schema & Migration (Prisma MySQL)

- [x] **7.2.1** Perbarui `apps/backend/prisma/schema.prisma` pada model `Event`:
  - Tambahkan `eventLink String? @db.VarChar(500)`
  - Tambahkan `isStarted Boolean @default(false)`
  - Tambahkan `startedAt DateTime?`
  - Tambahkan `endedAt DateTime?`
- [x] **7.2.2** Jalankan migrasi Prisma & generate client:
  - Jalankan `cd apps/backend && npx prisma migrate dev --name add_event_start_lifecycle_and_link`
  - Jalankan `cd apps/backend && npx prisma generate`
- [x] **7.2.3** Verifikasi struktur tabel `events` di MySQL memiliki kolom `eventLink`, `isStarted`, `startedAt`, dan `endedAt`

### Phase 7.3: Backend Domain & Application Layer (`apps/backend/src`)

#### 7.3.A Domain Entities & Domain Errors
- [x] **7.3.1** Perbarui `apps/backend/src/domain/errors/DomainErrors.ts`:
  - Tambahkan `EventNotStartedError` (`statusCode = 400`)
  - Tambahkan `EventAlreadyEndedError` (`statusCode = 400`)
  - Tambahkan `EventNotPublishedError` (`statusCode = 400`)
  - Tambahkan `CannotDeleteSelfError` (`statusCode = 400`)
  - Tambahkan `UserHasRelatedDataError` (`statusCode = 400`)
- [x] **7.3.2** Perbarui `apps/backend/src/domain/entities/Event.ts`:
  - Tambahkan properti `eventLink: string | null`, `isStarted: boolean`, `startedAt: Date | null`, `endedAt: Date | null` pada `EventProps`, `PublicEventJSON`, constructor, dan `toPublicJSON()`
  - Tambahkan method bisnis murni:
    - `start(at: Date = new Date()): void` (validasi `isPublished`, validasi `endedAt === null`, set `isStarted = true`, `startedAt = at`)
    - `end(at: Date = new Date()): void` (set `isStarted = false`, `endedAt = at`)
    - `isOpenForCheckInAndAttendance(): { allowed: boolean; reason?: 'NOT_PUBLISHED' | 'NOT_STARTED' | 'ENDED' }`
- [x] **7.3.3** Perbarui `apps/backend/src/domain/entities/User.ts`:
  - Ubah visibilitas agar `email` dan `passwordHash` dapat diperbarui secara terkontrol melalui method `updateByAdmin(data: { name?: string; email?: string; phone?: string | null; role?: Role; passwordHash?: string })`

#### 7.3.B Repository Interfaces & Concrete Prisma Repositories
- [x] **7.3.4** Perbarui `apps/backend/src/repositories/PrismaEventRepository.ts`:
  - Map kolom `eventLink`, `isStarted`, `startedAt`, dan `endedAt` pada `toDomain()`, `create()`, dan `update()`
- [x] **7.3.5** Perbarui `apps/backend/src/domain/repositories/IRegistrationRepository.ts` & `PrismaRegistrationRepository.ts`:
  - Perbarui `findAllByEvent` (atau tambah dukungan filter `checkInStatus` & `attendanceStatus`) untuk mendukung filtering lengkap pendaftar, check-in, dan absensi
  - Tambahkan method `getStats(filters: { eventId?: string; search?: string }): Promise<IRegistrationStats>` menggunakan agregasi Prisma (`groupBy` / `count`)
- [x] **7.3.6** Perbarui `apps/backend/src/domain/repositories/IUserRepository.ts` & `PrismaUserRepository.ts`:
  - Tambahkan kontrak & implementasi:
    - `findAll(filters?: { search?: string; role?: Role; skip?: number; take?: number }): Promise<{ users: User[]; total: number }>`
    - `countByRole(): Promise<{ total: number; admin: number; staff: number; user: number }>`
    - `hasCreatedEvents(userId: string): Promise<boolean>`
    - `delete(id: string): Promise<void>`
  - Perbarui `PrismaUserRepository.update(user)` agar turut menyimpan pembaruan kolom `email`

#### 7.3.C Application Use Cases
- [x] **7.3.7** Perbarui Use Cases Event (`apps/backend/src/use-cases/events/`):
  - `CreateEventUseCase.ts`: Terima dan simpan `eventLink`, inisialisasi `isStarted: false`, `startedAt: null`, `endedAt: null`
  - `UpdateEventUseCase.ts`: Dukungan update `eventLink` (termasuk reset ke `null`) serta reset `bannerUrl` ke `null` bila dikosongkan
  - `ListEventsUseCase.ts`: Sertakan `eventLink`, `isStarted`, `startedAt`, dan `endedAt` pada `EventListItemOutput`
- [x] **7.3.8** Buat `apps/backend/src/use-cases/events/StartEventUseCase.ts` & `EndEventUseCase.ts`:
  - `StartEventUseCase`: Cek event exist (`EventNotFoundError`), cek `isPublished` (`EventNotPublishedError`), cek belum berakhir (`EventAlreadyEndedError`), panggil `event.start()`, simpan & kembalikan `event.toPublicJSON()`
  - `EndEventUseCase`: Cek event exist, validasi event pernah dimulai (`startedAt !== null` / `isStarted`), panggil `event.end()`, simpan & kembalikan `event.toPublicJSON()`
- [x] **7.3.9** Perbarui `apps/backend/src/use-cases/staff/VerifyGateCheckInUseCase.ts`:
  - Jadikan `eventRepository` wajib pada constructor
  - Ambil data `event` berdasarkan `registration.eventId`, lempar `EventNotFoundError` jika tidak ada
  - Panggil `event.isOpenForCheckInAndAttendance()`:
    - Jika `NOT_STARTED` → lempar `EventNotStartedError` (`"Event \"<title>\" belum dimulai oleh Admin. Check-in hanya dapat dilakukan setelah event dimulai."`)
    - Jika `ENDED` → lempar `EventAlreadyEndedError` (`"Event \"<title>\" telah berakhir. Check-in gerbang sudah ditutup."`)
    - Jika `NOT_PUBLISHED` → lempar `EventNotPublishedError`
- [x] **7.3.10** Perbarui `apps/backend/src/use-cases/attendance/VerifyDynamicAttendanceUseCase.ts`:
  - Setelah cek `event.isPublished` dan `event.attendanceEnabled`, panggil `event.isOpenForCheckInAndAttendance()`:
    - Jika `NOT_STARTED` → lempar `EventNotStartedError` (`"Event \"<title>\" belum dimulai oleh Admin. Absensi hanya dapat dilakukan setelah event dimulai."`)
    - Jika `ENDED` → lempar `EventAlreadyEndedError` (`"Event \"<title>\" telah diakhiri oleh Admin. Sesi absensi sudah ditutup."`)
- [x] **7.3.11** Buat Use Cases Laporan & Export Peserta (`apps/backend/src/use-cases/registrations/`):
  - `GetParticipantStatsUseCase.ts`: Memanggil `registrationRepository.getStats({ eventId, search })` dan mengembalikan `IRegistrationStats`
  - `ExportParticipantsCsvUseCase.ts`: Mengambil seluruh registrasi sesuai filter (`eventId`, `status`, `checkInStatus`, `attendanceStatus`, `search`), melakukan batch lookup `eventRepository.findByIds()`, menyusun baris CSV dengan UTF-8 BOM (`\uFEFF`), dan menerapkan helper sanitasi anti *CSV Formula Injection* (prefix `'` untuk sel berawalan `=`, `+`, `-`, `@`, `\t`, `\r`)
- [x] **7.3.12** Buat Use Cases Master Data User (`apps/backend/src/use-cases/users/`):
  - `ListUsersUseCase.ts`: Ambil list user terpaginasi + filter `search`/`role` + ringkasan `countByRole()`
  - `GetUserDetailUseCase.ts`: Ambil detail user by ID (`UserNotFoundError` jika tidak ada)
  - `CreateUserUseCase.ts`: Validasi email unik (`DuplicateEmailError`), hash password dengan bcrypt, simpan user baru
  - `UpdateUserUseCase.ts`: Cek user exist, cek email unik bila berubah (`DuplicateEmailError`), cegah admin menurunkan role dirinya sendiri (`ForbiddenError`), hash password baru bila diisi, simpan
  - `DeleteUserUseCase.ts`: Cek user exist, larang hapus akun sendiri (`CannotDeleteSelfError`), cek `hasCreatedEvents(id)` (`UserHasRelatedDataError`), hapus user
- [x] **7.3.13** Ekspor seluruh use case baru di `apps/backend/src/use-cases/events/index.ts`, `registrations/index.ts`, `users/index.ts`, dan `use-cases/index.ts`

### Phase 7.4: Backend Delivery Mechanism (Controllers, Routes, Middlewares)

- [ ] **7.4.1** Perbarui `apps/backend/src/controllers/AdminEventController.ts`:
  - Perbarui `listAllEvents`: gunakan `findAllWithCount` dan kembalikan `{ ...event.toPublicJSON(), registeredCount }` sehingga `isStarted`, `startedAt`, `endedAt`, `eventLink`, dan `registeredCount` tersedia untuk frontend
  - Perbarui `createEvent` dan `updateEvent`: teruskan `eventLink` ke Use Case dan tangani `bannerUrl` link maupun penghapusan banner (`null`) dengan benar
  - Tambahkan method `startEvent` (`PATCH /api/admin/events/:id/start`) dan `endEvent` (`PATCH /api/admin/events/:id/end`)
- [ ] **7.4.2** Perbarui `apps/backend/src/controllers/AdminRegistrationController.ts`:
  - Perbarui `listRegistrations`: terima query params `checkInStatus` dan `attendanceStatus` (validasi dengan `ParticipantFilterSchema`), naikkan batas `limit` maksimal (mis. hingga `5000`) untuk kebutuhan tampilan laporan
  - Tambahkan method `getStats`: panggil `GetParticipantStatsUseCase`
  - Tambahkan method `exportCsv`: panggil `ExportParticipantsCsvUseCase`, set header `Content-Type: text/csv; charset=utf-8`, `Content-Disposition: attachment; filename="data-peserta-<timestamp>.csv"`, `X-Content-Type-Options: nosniff`
- [ ] **7.4.3** Buat `apps/backend/src/controllers/AdminUserController.ts` dan ekspor di `controllers/index.ts`:
  - `listUsers(req, res, next)`
  - `getUserDetail(req, res, next)`
  - `createUser(req, res, next)` (validasi `AdminCreateUserSchema`)
  - `updateUser(req, res, next)` (validasi `AdminUpdateUserSchema`, kirim `currentAdminId = req.user.userId`)
  - `deleteUser(req, res, next)` (kirim `currentAdminId = req.user.userId`)
- [ ] **7.4.4** Perbarui `apps/backend/src/routes/admin.routes.ts`:
  - Tambahkan `PATCH /events/:id/start` dan `PATCH /events/:id/end`
  - Tambahkan `GET /registrations/stats` dan `GET /registrations/export` **sebelum** route `GET /registrations/:id`
  - Tambahkan CRUD routes Master Data User:
    - `GET /users`
    - `GET /users/:id`
    - `POST /users`
    - `PUT /users/:id`
    - `DELETE /users/:id`

### Phase 7.5: Frontend Presentation & State (`apps/frontend/src`)

> Wajib mematuhi Design System (`design-system.css`) dan menggunakan `lucide-react` untuk semua icon (dilarang keras emoji).

- [ ] **7.5.1** Perbarui `apps/frontend/src/services/api/admin.api.ts`:
  - Perbarui `ListRegistrationsParams` dengan `checkInStatus?` dan `attendanceStatus?`
  - Tambahkan `startEvent(id)`, `endEvent(id)`
  - Tambahkan `getRegistrationStats(params)` dan `exportParticipantsCsv(params)` (trigger download Blob `.csv`)
  - Tambahkan `listUsers(params)`, `getUserDetail(id)`, `createUser(data)`, `updateUser(id, data)`, `deleteUser(id)`
- [ ] **7.5.2** Perbarui `apps/frontend/src/layouts/AdminLayout.tsx`:
  - Tambahkan item sidebar **"Data & Laporan Peserta"** (`/admin/participants`, icon `Users`)
  - Tambahkan item sidebar **"Master Data User"** (`/admin/users`, icon `UserCog`)
- [ ] **7.5.3** Perbarui `apps/frontend/src/pages/admin/EventListPage.tsx`:
  - Tambahkan state timer `now` (update tiap 30 detik) untuk evaluasi otomatis alert 1 jam sebelum event dimulai
  - Tampilkan **Alert Banner Peringatan** (`AlertTriangle` / `BellRing` dari `lucide-react`) untuk setiap event `isPublished && !isStarted && !endedAt` yang berada dalam rentang `<= 1 jam sebelum eventStartDate` hingga `eventEndDate`, lengkap dengan informasi sisa waktu (atau keterangan sudah melewati jam mulai) dan tombol langsung **"Mulai Event"**
  - Tambahkan kolom/badge status pelaksanaan (`Belum Dimulai`, `Sedang Berlangsung`, `Selesai`)
  - Tambahkan tombol aksi **"Mulai Event"** (`Play` icon) dan **"Akhiri Event"** (`Square` icon) dengan modal konfirmasi
  - Tambahkan tombol shortcut **"Data Peserta"** (`Users` icon) menuju `/admin/participants?eventId=<id>`
- [ ] **7.5.4** Perbarui `apps/frontend/src/pages/admin/EventFormPage.tsx`:
  - Pada kartu **Banner Event**: tambahkan selector mode **"Upload Gambar"** vs **"Input Link URL"** (`Upload` vs `Link2` icon `lucide-react`), input teks URL gambar dengan validasi `http(s)://`, live preview gambar dari URL, dan tombol hapus banner
  - Pada kartu **Informasi Dasar**: tambahkan input opsional **"Link Terkait Event (Opsional)"** (`eventLink`, icon `Link2`) untuk link Zoom/Google Meet, Google Maps, grup peserta, atau website acara beserta validasi URL sisi klien; kirim `eventLink` dan `bannerUrl` dengan benar saat submit `FormData`
- [ ] **7.5.5** Perbarui `apps/frontend/src/pages/admin/VenuePresenterPage.tsx`:
  - Ganti pemanggilan `eventsApi.getEventBySlug(id)` dengan `adminApi.getAdminEventDetail(id)` agar draft event dan status `isStarted` terbaca akurat
  - Jika `!event.isStarted`, tampilkan banner peringatan **"Event Belum Dimulai"** dan tombol **"Mulai Event Sekarang"** langsung di bar atas layar presenter
- [ ] **7.5.6** Buat halaman `apps/frontend/src/pages/admin/ParticipantReportPage.tsx`:
  - Summary cards: Total Pendaftar, Terkonfirmasi, Sudah Check-In, Sudah Absen (Hadir)
  - Filter dropdown Event (mendukung query param `?eventId=`), Search input, Tab kategori (`Semua Pendaftar`, `Sudah Check-In`, `Belum Check-In`, `Sudah Absen`, `Belum Absen`), dan dropdown Filter Status Pendaftaran
  - Tabel lengkap peserta (Nama, Email, No. HP, Event, Kode Tiket, Status Tiket, Status & Waktu Check-In, Status & Waktu Absensi, Tanggal Daftar)
  - Tombol **"Export CSV / Excel"** (`Download` icon `lucide-react`) untuk mengunduh laporan sesuai filter aktif
- [ ] **7.5.7** Buat halaman `apps/frontend/src/pages/admin/UserManagementPage.tsx`:
  - Summary cards: Total User, Admin, Staff, Peserta/User
  - Tab filter Role (`Semua`, `ADMIN`, `STAFF`, `USER`), Search bar (nama/email/telepon), dan tombol **"Tambah User Baru"** (`UserPlus` icon)
  - Tabel daftar user dengan badge Role, info kontak, tanggal dibuat, dan tombol Edit / Hapus
  - Modal Tambah / Edit User dengan validasi input, pilihan Role, dan toggle show/hide password (`Eye`/`EyeOff`)
  - Modal Konfirmasi Hapus User (mencegah penghapusan akun admin yang sedang aktif login)
- [ ] **7.5.8** Perbarui `apps/frontend/src/pages/public/EventDetailPage.tsx`:
  - Jika `event.eventLink` tersedia, tampilkan kartu/tombol **"Buka Tautan Acara"** (`ExternalLink` & `Link2` icon `lucide-react`) dengan `target="_blank" rel="noopener noreferrer"`
- [ ] **7.5.9** Perbarui `apps/frontend/src/pages/attendee/DigitalTicketPage.tsx`:
  - Jika `!event.isStarted && !event.endedAt`, tampilkan banner pemberitahuan bahwa event belum dimulai oleh Admin dan nonaktifkan tombol **"Pindai QR Absensi Layar"**
  - Jika `event.endedAt`, tampilkan status event telah berakhir dan nonaktifkan tombol absensi
  - Tampilkan tautan `event.eventLink` jika tersedia pada halaman detail tiket
- [ ] **7.5.10** Perbarui `apps/frontend/src/App.tsx`:
  - Daftarkan route `/admin/participants` → `<ParticipantReportPage />` dan `/admin/users` → `<UserManagementPage />` di dalam `AdminLayout`

### Phase 7.6: Integration, Testing & Verification

- [ ] **7.6.1** Verifikasi TypeScript & Build seluruh monorepo:
  - `npm run type-check -w packages/shared` (0 error)
  - `npm run build -w packages/shared` (sukses)
  - `npm run type-check -w apps/backend` (0 error)
  - `npm run type-check -w apps/frontend` (0 error)
  - `npm run build -w apps/frontend` (build produksi sukses)
- [ ] **7.6.2** Pengujian Integrasi Backend (terhadap MySQL):
  - Uji `POST /api/staff/check-in` & `POST /api/attendance/verify` saat event `isStarted = false` → ditolak `400 EventNotStartedError`
  - Uji `PATCH /api/admin/events/:id/start` → sukses (`isStarted = true`), kemudian check-in & absensi berhasil (`200`)
  - Uji `PATCH /api/admin/events/:id/end` → check-in & absensi kembali ditolak (`400 EventAlreadyEndedError`)
  - Uji `GET /api/admin/registrations` filter `checkInStatus` & `attendanceStatus`, `GET /api/admin/registrations/stats`, dan `GET /api/admin/registrations/export` (cek UTF-8 BOM CSV & sanitasi formula injection `=SUM(...)`)
  - Uji CRUD `GET/POST/PUT/DELETE /api/admin/users` termasuk pencegahan hapus diri sendiri, pencegahan ubah role diri sendiri, dan pencegahan hapus user yang memiliki event
  - Uji create/update event dengan `eventLink` valid (`https://...`), `bannerUrl` berupa link eksternal, dan penolakan URL berbahaya (`javascript:alert(1)`)
- [ ] **7.6.3** Verifikasi UI & Standar Kode:
  - Pastikan tidak ada emoji di seluruh kode komponen baru/terubah (`lucide-react` 100%)
  - Verifikasi alert 1 jam sebelum event dimulai tampil di `EventListPage`, tombol Mulai/Akhiri Event berfungsi, halaman Data & Laporan Peserta + Export CSV berfungsi, halaman Master Data User berfungsi, dan input link pada `EventFormPage` berjalan mulus

---

## Ringkasan File yang Akan Dibuat/Dimodifikasi (Keseluruhan)

| Phase | File Baru / Diperbarui | Estimasi |
|:---|:---|:---|
| Phase 0 | 5 file (config root) | ~30 menit |
| Phase 1 | ~12 file (shared package) | ~1 jam |
| Phase 2 | 2 file (schema.prisma, seed) | ~45 menit |
| Phase 3 | ~35 file (domain + use cases + services) | ~4 jam |
| Phase 4 | ~18 file (controllers + routes + middlewares) | ~3 jam |
| Phase 5 | ~40 file (pages + components + hooks) | ~6 jam |
| Phase 6 – 6.1 | Testing, security hardening & bug fixes | ~3 jam |
| Phase 7 | ~30 file (export peserta, start gate, master user, opsi link) | ~4 jam |
| **Total** | **~142 file** | **~22 jam** |
