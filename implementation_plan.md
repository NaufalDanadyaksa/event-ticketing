# Implementation Plan — Security Hardening & Functional Bug Fixes (Phase 6.1)

**Tanggal**: 2026-12-01  
**Status**: ⏳ Menunggu Persetujuan Eksekusi Pengguna (Execution Freeze)  
**Referensi Aturan**: [GEMINI.md](file:///Users/md101/dev/js/event-ticketing/GEMINI.md)

---

## 1. Ringkasan Kebutuhan (Overview)

Menindaklanjuti hasil audit keamanan dan review kode menyeluruh, fase ini memperbaiki **4 celah keamanan** dan **5 bug fungsional/konkurensi** di lapisan Shared, Backend, dan Frontend tanpa mengubah arsitektur Clean Architecture:

### Celah Keamanan (Security)
1. **JWT Secret & Expiry Konsisten**: Menghapus fallback `JWT_SECRET` yang berbeda-beda & lemah (`default-jwt-secret-key-change-in-prod` vs `event_ticketing_jwt_secret_dev_key`), memusatkan konfigurasi JWT, fail-fast bila `JWT_SECRET` belum diset di production, dan menghormati `process.env.JWT_EXPIRES_IN`.
2. **Proteksi File Bukti Transfer (`/uploads/receipts`)**: Memisahkan static serving publik (`/uploads/banners`) dari file sensitif bukti transfer (`/uploads/receipts`). File bukti transfer hanya boleh diakses melalui endpoint terotentikasi (`ADMIN` atau pemilik tiket).
3. **Validasi Upload Anti-XSS & Magic Bytes**: Memvalidasi ekstensi file (`['.jpg', '.jpeg', '.png', '.pdf']`), memverifikasi *magic bytes* (signature biner JPEG/PNG/PDF) selain `mimetype`, memaksa ekstensi aman, dan mengirim header `X-Content-Type-Options: nosniff` agar kebal terhadap Stored XSS / spoofing file HTML/SVG.
4. **Proteksi Draft Event**: Memblokir akses endpoint publik `GET /api/events/:slug` dan pendaftaran `POST /api/events/:id/register` apabila event masih berstatus draft (`isPublished === false`).

### Bug Fungsional & Konkurensi
1. **Atomic Transaction Anti-Overbooking**: Melindungi `RegisterAttendeeUseCase` dengan transaksi database atomik (`prisma.$transaction`) dan *row lock* (`SELECT ... FOR UPDATE` pada tabel `events`) untuk mencegah race condition kuota berlebih dan pendaftaran ganda paralel.
2. **Alur Pembayaran Susulan (`WAITING_PAYMENT`) & Validasi Input User Login**:
   - Memastikan pendaftaran event berbayar tanpa bukti bayar tetap dapat mengunggah bukti bayar susulan via endpoint khusus `POST /api/tickets/view/:magicToken/payment-proof` (menghubungkan `UploadPaymentProofUseCase`), sekaligus menampilkan form unggah di `DigitalTicketPage.tsx` bila status masih `WAITING_PAYMENT` atau `REJECTED`.
   - Memvalidasi field `name`, `email`, `phone` dengan Zod meskipun pendaftar sudah login.
3. **Sinkronisasi `AdminRegistrationController` & `PaymentReviewPage`**:
   - Menambahkan `eventTitle` pada response `GET /api/admin/registrations` agar sesuai kontrak `IRegistrationListItem` (`packages/shared`).
   - Memperbarui state `ticketCode` langsung saat Admin menekan tombol Approve di `PaymentReviewPage.tsx`.
4. **Update Slug & Validasi Lintas-Field di `UpdateEventUseCase`**:
   - Memperbarui `slug` secara unik saat `title` event diubah.
   - Memvalidasi konsistensi tanggal dan rekening berbayar saat update event.
5. **Validasi Jadwal Event pada Dynamic Attendance**:
   - Memastikan `VerifyDynamicAttendanceUseCase` memverifikasi status konfirmasi serta jendela waktu acara yang wajar (`eventStartDate - 2 jam` s.d. `eventEndDate + 2 jam`) atau status publikasi aktif.

---

## 2. Pemetaan Clean Architecture

```
[ packages/shared ]
  └── validations/
      ├── registration.schema.ts <-- Tambah AttendeeRegisterSchema (validasi terpadu guest & logged-in user)
      └── event.schema.ts        <-- Tambah helper refine untuk UpdateEventSchema jika field terkait dikirim

[ apps/backend/src/infrastructure ]
  ├── config/jwt.ts              <-- Single source of truth JWT_SECRET & JWT_EXPIRES_IN (fail-fast production)
  └── prisma.ts                  <-- Export helper/client untuk atomic transaction

[ apps/backend/src/domain ]
  └── repositories/
      └── IRegistrationRepository.ts <-- Kontrak transactional registration / lock atau method atomik

[ apps/backend/src/use-cases ]
  ├── auth/LoginUserUseCase.ts & RegisterUserUseCase.ts <-- Pakai config/jwt.ts
  ├── events/GetEventDetailUseCase.ts                   <-- Tolak draft event (isPublished=false)
  ├── events/UpdateEventUseCase.ts                      <-- Update slug unik saat title berubah + validasi konsistensi
  ├── registrations/RegisterAttendeeUseCase.ts          <-- Atomic prisma.$transaction + row lock + cek isPublished
  └── attendance/VerifyDynamicAttendanceUseCase.ts      <-- Cek event aktif/published & time window wajar

[ apps/backend/src/middlewares ]
  ├── authMiddleware.ts          <-- Pakai config/jwt.ts (hapus fallback secret berbeda)
  └── uploadMiddleware.ts        <-- Magic-byte file validation + strict extension whitelist

[ apps/backend/src/controllers & routes ]
  ├── index.ts                   <-- Hanya static /uploads/banners; proteksi /uploads/receipts
  ├── registration.routes.ts     <-- Tambah POST /api/tickets/view/:magicToken/payment-proof
  ├── RegistrationController.ts  <-- Validasi input user login + handler uploadProofByMagicToken
  └── AdminRegistrationController.ts <-- Sertakan eventTitle via batch eventRepository.findByIds + endpoint view receipt

[ apps/frontend/src ]
  ├── services/api/registrations.api.ts <-- Tambah uploadPaymentProof(magicToken, formData)
  ├── pages/admin/PaymentReviewPage.tsx <-- Update ticketCode instan saat approve + autentikasi akses bukti bayar
  └── pages/attendee/DigitalTicketPage.tsx <-- Form upload ulang bukti bayar saat WAITING_PAYMENT / REJECTED
```

---

## 3. Kontrak API & Keamanan Baru

### 3.1 Akses Bukti Transfer Terproteksi
- `GET /api/admin/registrations/:id/receipt` `[authMiddleware, roleGuard(Role.ADMIN)]`
  - Mengirim file gambar/PDF bukti transfer dengan header `X-Content-Type-Options: nosniff` dan `Content-Disposition: inline`.
  - Route publik `/uploads/receipts/*` pada `express.static` **dihapus** (hanya `/uploads/banners` yang dibuka publik).
  - Untuk pemilik tiket via magic link (`DigitalTicketPage`), jika ingin preview bukti miliknya, disediakan endpoint `GET /api/tickets/view/:magicToken/receipt` yang memverifikasi kecocokan `magicToken`.

### 3.2 Upload Bukti Bayar Susulan / Ulang
- `POST /api/tickets/view/:magicToken/payment-proof` `[uploadReceipt]`
  - Validasi status registrasi harus `WAITING_PAYMENT` atau `REJECTED`.
  - Mengupdate `paymentProofUrl`, mengubah status menjadi `PAYMENT_SUBMITTED`, dan menghapus `rejectionReason`.

### 3.3 `GET /api/admin/registrations`
- Response item dilengkapi `eventTitle`:
  ```json
  {
    "id": "uuid",
    "ticketCode": null,
    "name": "Budi",
    "email": "budi@example.com",
    "status": "PAYMENT_SUBMITTED",
    "eventId": "uuid-event",
    "eventTitle": "Workshop Clean Architecture",
    "paymentProofUrl": "/uploads/receipts/..."
  }
  ```

---

## 4. Penanganan Error & Edge Cases
1. **Konkurensi Kuota**: 5 request paralel untuk event berkuota 1 hanya meloloskan 1 request (`201`), dan 4 request lain menerima `400 EventQuotaFullError`.
2. **Magic-Byte Spoofing**: File `.html` atau `.exe` yang diberi ekstensi `.png` dan `Content-Type: image/png` ditolak dengan `400` sebelum atau sesudah inspeksi buffer, serta file tidak sah otomatis dihapus dari disk.
3. **Draft Event**: `GET /api/events/:draftSlug` dan `POST /api/events/:draftId/register` mengembalikan `404 EventNotFoundError`.
4. **PaymentReviewPage Approve**: `ticketCode` yang baru diterbitkan oleh backend langsung tampil di baris tabel tanpa perlu refresh halaman.

---

## 5. Rencana Pengujian & Verifikasi
1. Jalankan `npm run type-check` dan `npm run build` di seluruh monorepo (`shared`, `backend`, `frontend`).
2. Perbarui & jalankan skrip pengujian integrasi terhadap MySQL untuk memverifikasi:
   - Race condition test: `Promise.all` 5 request pendaftaran paralel pada event berkuota 1 → tepat 1 berhasil, 4 gagal.
   - Akses `/uploads/receipts/...` tanpa auth → `404`/`401`, sedangkan `/api/admin/registrations/:id/receipt` dengan token `ADMIN` → `200`, dengan token `USER`/`STAFF` → `403`.
   - Upload file palsu (`.html` dengan header `image/png`) ditolak `400`.
   - Draft event ditolak pada endpoint publik & pendaftaran.
   - `GET /api/admin/registrations` mengembalikan `eventTitle` valid.
   - Upload bukti susulan via magic token mengubah `WAITING_PAYMENT` / `REJECTED` → `PAYMENT_SUBMITTED`.
