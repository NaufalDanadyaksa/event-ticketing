# Implementation Plan — Revisi & Fitur Baru (Phase 7)

**Tanggal**: 2026-12-01  
**Status**: ⏳ Menunggu Persetujuan Eksekusi Pengguna (Execution Freeze)  
**Referensi Aturan**: [GEMINI.md](file:///Users/md101/dev/js/event-ticketing/GEMINI.md) | [AGENTS.md](file:///Users/md101/dev/js/event-ticketing/AGENTS.md)

---

## 1. Ringkasan Kebutuhan (Overview)

Revisi Phase 7 menambahkan 4 peningkatan fungsional utama pada sistem Event Ticketing & Dynamic Attendance dengan tetap mematuhi **Clean Architecture** dan **Design System (Biru Muda + Lucide React)**:

1. **Laporan & Export Data Peserta untuk Admin (Daftar, Check-In, Absensi)**:
   - Admin dapat melihat daftar lengkap peserta yang **mendaftar**, **sudah/belum check-in gerbang**, dan **sudah/belum absen (kehadiran sesi)** beserta ringkasan statistik per event maupun global.
   - Admin dapat **mengekspor data peserta** sesuai filter aktif ke format **CSV (UTF-8 BOM, kompatibel langsung dengan Microsoft Excel & Google Sheets)** melalui endpoint terproteksi dengan sanitasi anti *CSV Formula Injection*.

2. **Gerbang Siklus Mulai Event oleh Admin (`Event Start Gate`) & Alert 1 Jam Sebelum Mulai**:
   - Peserta **tidak dapat** melakukan **check-in gerbang** (scan QR oleh Staff) maupun **absensi dinamis** (scan QR proyektor oleh Peserta) sebelum Admin secara eksplisit menekan tombol **"Mulai Event"**.
   - **Alert Otomatis 1 Jam Sebelum Mulai**: Pada halaman Manajemen Event Admin, sistem menampilkan banner peringatan (*alert*) yang menonjol apabila ada event berstatus *Published* yang akan dimulai dalam **≤ 1 jam** (atau sudah melewati jam mulai) namun belum di-*start* oleh Admin, lengkap dengan tombol pintas **"Mulai Event"**.
   - Admin juga dapat menekan **"Akhiri Event"** apabila acara telah selesai sehingga check-in dan absensi otomatis ditutup.

3. **Master Data User (CRUD Manajemen Akun Admin, Staff, & User)**:
   - Admin memiliki menu dan halaman khusus **Master Data User** (`/admin/users`) untuk melihat, mencari, memfilter berdasarkan role (`ADMIN`, `STAFF`, `USER`), menambah akun baru, mengubah profil/role/reset password akun, dan menghapus akun dengan proteksi keamanan.

4. **Opsi Input untuk Link (Link Acara & Link URL Banner)**:
   - **Link Acara (`eventLink`)**: Menambahkan field opsional URL link pada form Event (`EventFormPage`) untuk menyematkan tautan eksternal acara (Zoom/Google Meet, Google Maps lokasi, grup peserta, atau halaman informasi acara) dengan validasi ketat protokol `http://` / `https://`, lalu menampilkannya di halaman detail event publik (`EventDetailPage`) dan tiket digital (`DigitalTicketPage`).
   - **Opsi Link URL pada Banner Event (`bannerUrl`)**: Menambahkan pilihan mode input pada kartu Banner Event di `EventFormPage` antara **"Upload File Gambar"** atau **"Input Link URL Gambar"** lengkap dengan live preview.

---

## 2. Pemetaan Clean Architecture

```text
[ packages/shared ] (Single Source of Truth)
  ├── types/
  │   ├── event.types.ts        <-- Tambah isStarted, startedAt, endedAt, eventLink pada IEvent & IEventListItem
  │   ├── registration.types.ts <-- Tambah IRegistrationStats untuk ringkasan pendaftar/check-in/absen
  │   └── user.types.ts         <-- Tambah IUserStats & IUserListResult untuk Master Data User
  └── validations/
      ├── event.schema.ts       <-- Tambah eventLink (validasi URL http/https) & normalisasi bannerUrl link/kosong
      ├── registration.schema.ts<-- Tambah ParticipantReportFilterSchema (filter checkInStatus, attendanceStatus, dll.)
      └── user.schema.ts        <-- Baru: AdminCreateUserSchema & AdminUpdateUserSchema

[ apps/backend/prisma ]
  └── schema.prisma             <-- Tambah pada model Event: isStarted, startedAt, endedAt, eventLink

[ apps/backend/src/domain ] (Pure TypeScript, Zero Framework Imports)
  ├── entities/
  │   ├── Event.ts              <-- Tambah isStarted, startedAt, endedAt, eventLink; method start(), end(), isOpenForCheckInAndAttendance()
  │   └── User.ts               <-- Tambah method updateByAdmin() untuk pembaruan data/role/email/passwordHash
  ├── errors/
  │   └── DomainErrors.ts       <-- Tambah EventNotStartedError, EventAlreadyEndedError, EventNotPublishedError,
  │                                 CannotDeleteSelfError, UserHasRelatedDataError
  └── repositories/
      ├── IEventRepository.ts        <-- Mapping field baru pada interface kontrak bila perlu
      ├── IRegistrationRepository.ts <-- Tambah countStats(filters) & perluas filter findAll
      └── IUserRepository.ts         <-- Tambah findAll(filters), countByRole(), hasCreatedEvents(id), delete(id)

[ apps/backend/src/use-cases ] (Application Business Rules)
  ├── events/
  │   ├── CreateEventUseCase.ts      <-- Simpan eventLink, default isStarted=false
  │   ├── UpdateEventUseCase.ts      <-- Update eventLink & izinkan clear bannerUrl
  │   ├── ListEventsUseCase.ts       <-- Sertakan isStarted, startedAt, endedAt, eventLink
  │   ├── StartEventUseCase.ts       <-- Baru: validasi isPublished & belum ended, set isStarted=true, startedAt=now
  │   └── EndEventUseCase.ts         <-- Baru: validasi sudah dimulai, set isStarted=false, endedAt=now
  ├── staff/
  │   └── VerifyGateCheckInUseCase.ts<-- Wajib cek event.isOpenForCheckInAndAttendance() (tolak jika belum start / sudah end)
  ├── attendance/
  │   └── VerifyDynamicAttendanceUseCase.ts <-- Wajib cek event.isOpenForCheckInAndAttendance() sebelum verifikasi TOTP
  ├── registrations/
  │   ├── GetParticipantStatsUseCase.ts     <-- Baru: hitung ringkasan total, confirmed, checkedIn, attended
  │   └── ExportParticipantsCsvUseCase.ts   <-- Baru: generate CSV UTF-8 BOM + sanitasi formula injection
  └── users/ (Baru)
      ├── ListUsersUseCase.ts
      ├── GetUserDetailUseCase.ts
      ├── CreateUserUseCase.ts
      ├── UpdateUserUseCase.ts
      └── DeleteUserUseCase.ts

[ apps/backend/src/repositories & controllers & routes ] (Interface Adapters)
  ├── repositories/
  │   ├── PrismaEventRepository.ts        <-- Map isStarted, startedAt, endedAt, eventLink
  │   ├── PrismaRegistrationRepository.ts <-- Implementasi findAll filter checkInStatus/attendanceStatus & getStats()
  │   └── PrismaUserRepository.ts         <-- Implementasi findAll, countByRole, hasCreatedEvents, delete, update email
  ├── controllers/
  │   ├── AdminEventController.ts         <-- Tambah startEvent, endEvent; listAllEvents gunakan findAllWithCount + toPublicJSON
  │   ├── AdminRegistrationController.ts  <-- Perluas listRegistrations filter; tambah getStats & exportCsv
  │   └── AdminUserController.ts          <-- Baru: listUsers, getUserDetail, createUser, updateUser, deleteUser
  └── routes/
      └── admin.routes.ts                 <-- Tambah route start/end event, stats/export peserta, & CRUD /users

[ apps/frontend/src ] (Presentation Layer)
  ├── services/api/admin.api.ts         <-- Tambah endpoint start/end event, stats/export peserta, & CRUD user
  ├── layouts/AdminLayout.tsx           <-- Tambah menu sidebar "Data & Laporan Peserta" & "Master Data User"
  ├── pages/admin/
  │   ├── EventListPage.tsx             <-- Alert 1 jam sebelum mulai, badge status event, tombol Mulai/Akhiri Event, shortcut Peserta
  │   ├── EventFormPage.tsx             <-- Opsi input Banner (Upload File vs Link URL) & field Link Acara (eventLink)
  │   ├── VenuePresenterPage.tsx        <-- Fetch via getAdminEventDetail, tampilkan status belum dimulai & tombol Mulai Event
  │   ├── ParticipantReportPage.tsx     <-- Baru: lihat & filter pendaftar/check-in/absen + tombol Export CSV
  │   └── UserManagementPage.tsx        <-- Baru: Master Data User (stats, filter role, search, modal tambah/edit, hapus)
  ├── pages/public/EventDetailPage.tsx  <-- Tampilkan tombol/link eksternal eventLink jika tersedia
  ├── pages/attendee/DigitalTicketPage.tsx <-- Nonaktifkan scan absensi & tampilkan banner bila event belum dimulai Admin; tampilkan eventLink
  └── App.tsx                           <-- Daftarkan route /admin/participants dan /admin/users
```

---

## 3. Spesifikasi Database & Migrasi (Prisma MySQL)

Pada `apps/backend/prisma/schema.prisma`, model `Event` diperbarui dengan 4 kolom baru:

```prisma
model Event {
  // ... kolom eksisting ...
  eventLink            String?        @db.VarChar(500)
  isStarted            Boolean        @default(false)
  startedAt            DateTime?
  endedAt              DateTime?
  // ... relasi eksisting ...
}
```

**Alasan desain kolom:**
- `isStarted` (`Boolean`, default `false`) memisahkan status **publikasi katalog** (`isPublished`) dari status **pelaksanaan acara** (`isStarted`). Event dapat dipublikasikan berminggu-minggu sebelum hari-H untuk pendaftaran, namun check-in gerbang & absensi QR dinamis terkunci sampai Admin memulai event.
- `startedAt` dan `endedAt` menyimpan jejak audit waktu pasti kapan Admin memulai dan mengakhiri acara.
- `eventLink` bersifat opsional (`String?`, maksimal 500 karakter) untuk menampung tautan eksternal acara.

**Perintah migrasi yang akan dijalankan saat fase eksekusi:**
```bash
cd apps/backend && npx prisma migrate dev --name add_event_start_lifecycle_and_link
cd apps/backend && npx prisma generate
```

---

## 4. Kontrak API (API Specifications)

Seluruh endpoint Admin di bawah ini dilindungi oleh `authMiddleware` dan `roleGuard(Role.ADMIN)`.

### 4.1 Data & Export Peserta (Admin)
1. **Perluasan `GET /api/admin/registrations`**
   - **Query Params**: `eventId?`, `status?`, `checkInStatus?` (`NOT_CHECKED_IN` | `CHECKED_IN`), `attendanceStatus?` (`ABSENT` | `ATTENDED`), `search?`, `page?`, `limit?` (default 20, max 5000).
   - **Success Response (`200`)**: `{ success: true, message: string, data: IRegistrationListItem[] }` (backward-compatible dengan `PaymentReviewPage` dan `VenuePresenterPage`).

2. **`GET /api/admin/registrations/stats`** *(didaftarkan sebelum `/registrations/:id`)*
   - **Query Params**: `eventId?`, `search?`
   - **Success Response (`200`)**:
     ```json
     {
       "success": true,
       "message": "Statistik peserta berhasil diambil",
       "data": {
         "total": 120,
         "confirmed": 100,
         "waitingPayment": 10,
         "paymentSubmitted": 5,
         "rejected": 5,
         "cancelled": 0,
         "checkedIn": 78,
         "notCheckedIn": 22,
         "attended": 65,
         "absent": 35
       }
     }
     ```

3. **`GET /api/admin/registrations/export`** *(didaftarkan sebelum `/registrations/:id`)*
   - **Query Params**: `eventId?`, `status?`, `checkInStatus?`, `attendanceStatus?`, `search?`
   - **Response Headers**:
     - `Content-Type: text/csv; charset=utf-8`
     - `Content-Disposition: attachment; filename="data-peserta-YYYYMMDD-HHmmss.csv"`
     - `X-Content-Type-Options: nosniff`
   - **Body**: UTF-8 BOM (`\uFEFF`) + header CSV (`No,Kode Tiket,Nama Peserta,Email,No. Telepon,Event,Status Pendaftaran,Status Check-In,Waktu Check-In,Status Absensi,Waktu Absen,Tanggal Daftar`).

### 4.2 Siklus Mulai & Akhiri Event (Admin)
1. **`PATCH /api/admin/events/:id/start`**
   - **Success Response (`200`)**: `{ success: true, message: "Event berhasil dimulai. Check-in dan absensi kini aktif.", data: PublicEventJSON }`
   - **Error Responses**:
     - `404 EventNotFoundError` jika event tidak ditemukan.
     - `400 EventNotPublishedError` jika `isPublished === false`.
     - `400 EventAlreadyEndedError` jika `endedAt !== null`.

2. **`PATCH /api/admin/events/:id/end`**
   - **Success Response (`200`)**: `{ success: true, message: "Event berhasil diakhiri. Check-in dan absensi telah ditutup.", data: PublicEventJSON }`
   - **Error Responses**:
     - `404 EventNotFoundError`
     - `400 EventNotStartedError` jika event belum pernah dimulai.

3. **Dampak pada Endpoint Existing Check-In & Attendance**:
   - `POST /api/staff/check-in` (`VerifyGateCheckInUseCase`):
     - Jika event belum di-start admin → `400`: `"Event \"<Judul>\" belum dimulai oleh Admin. Check-in hanya dapat dilakukan setelah event dimulai."`
     - Jika event sudah diakhiri admin → `400`: `"Event \"<Judul>\" telah berakhir. Sesi check-in sudah ditutup."`
   - `POST /api/attendance/verify` (`VerifyDynamicAttendanceUseCase`):
     - Jika event belum di-start admin → `400`: `"Event \"<Judul>\" belum dimulai oleh Admin. Absensi hanya dapat dilakukan setelah event dimulai."`
     - Jika event sudah diakhiri admin → `400`: `"Event \"<Judul>\" telah diakhiri oleh Admin. Sesi absensi sudah ditutup."`

### 4.3 Master Data User (Admin)
1. **`GET /api/admin/users`**
   - **Query Params**: `search?`, `role?` (`ADMIN` | `STAFF` | `USER`), `page?` (default 1), `limit?` (default 20).
   - **Success Response (`200`)**:
     ```json
     {
       "success": true,
       "message": "Daftar user berhasil diambil",
       "data": {
         "users": [{ "id": "...", "name": "...", "email": "...", "phone": "...", "role": "STAFF", "createdAt": "...", "updatedAt": "..." }],
         "total": 15,
         "page": 1,
         "limit": 20,
         "stats": { "total": 15, "admin": 2, "staff": 3, "user": 10 }
       }
     }
     ```
2. **`GET /api/admin/users/:id`** → Detail user (`IUser`, tanpa `passwordHash`).
3. **`POST /api/admin/users`**
   - **Body**: `{ name, email, password, phone?, role }` (validasi `AdminCreateUserSchema`).
   - **Success (`201`)**: `{ success: true, message: "User berhasil dibuat", data: IUser }`.
   - **Error (`409`)**: `DuplicateEmailError`.
4. **`PUT /api/admin/users/:id`**
   - **Body**: `{ name?, email?, phone?, role?, password? }` (validasi `AdminUpdateUserSchema`).
   - **Success (`200`)**: `{ success: true, message: "Data user berhasil diperbarui", data: IUser }`.
   - **Error (`400`/`403`/`404`/`409`)**: Guard tidak boleh mengubah role akun sendiri menjadi non-ADMIN; email duplikat ditolak `409`.
5. **`DELETE /api/admin/users/:id`**
   - **Success (`200`)**: `{ success: true, message: "User berhasil dihapus" }`.
   - **Error (`400`/`404`)**: Menolak penghapusan diri sendiri (`CannotDeleteSelfError`) dan menolak jika user masih menjadi pembuat event (`UserHasRelatedDataError`).

### 4.4 Opsi Input Link pada Event
- **`POST /api/admin/events` & `PUT /api/admin/events/:id`**:
  - Menerima `eventLink` (URL opsional `http://`/`https://` atau string kosong untuk menghapus link).
  - Menerima `bannerUrl` baik dari file upload (`req.file`) maupun dari input teks URL link (`https://...` / `http://...`), atau string kosong untuk menghapus banner saat edit.

---

## 5. Frontend Architecture & Flow (`apps/frontend`)

Semua komponen UI wajib menggunakan `lucide-react` (dilarang keras emoji) dan mengikuti design system palet biru muda + glass-morphism.

1. **`AdminLayout.tsx` & `App.tsx`**:
   - Tambah navigasi sidebar:
     - `Manajemen Event` (`/admin/events`, icon `CalendarDays`)
     - `Data & Laporan Peserta` (`/admin/participants`, icon `Users`)
     - `Verifikasi Pembayaran` (`/admin/payments`, icon `CreditCard`)
     - `Master Data User` (`/admin/users`, icon `UserCog`)
     - `Gate Scanner Staff` (`/staff/scan`, icon `ScanLine`)
   - Daftarkan `<Route path="participants" element={<ParticipantReportPage />} />` dan `<Route path="users" element={<UserManagementPage />} />`.

2. **`EventListPage.tsx` (Alert 1 Jam Sebelum Mulai & Tombol Start/End Event)**:
   - Gunakan timer interval 30 detik (`now`) untuk memantau jadwal mulai event secara real-time.
   - **Logika Alert**: Filter event di mana `event.isPublished && !event.isStarted && !event.endedAt`, dan selisih waktu `new Date(event.eventStartDate).getTime() - now <= 60 * 60 * 1000` (1 jam sebelum mulai hingga sebelum `eventEndDate`).
   - Tampilkan **Alert Banner** di bagian atas halaman dengan icon `AlertTriangle` / `BellRing` dari `lucide-react`, daftar event yang belum dimulai beserta sisa waktu menuju jam mulai (atau keterangan sudah melewati jam mulai), dan tombol langsung **"Mulai Event"** (`Play` icon).
   - Pada tabel event:
     - Tampilkan badge status pelaksanaan: `Belum Dimulai` (amber), `Sedang Berlangsung` (emerald dengan dot berkedip), `Selesai` (slate).
     - Tambah tombol **"Mulai Event"** / **"Akhiri Event"** dengan modal konfirmasi.
     - Tambah tombol pintas **"Lihat Peserta"** (`Users` icon) → navigasi ke `/admin/participants?eventId=<event.id>`.

3. **`VenuePresenterPage.tsx`**:
   - Muat data event via `adminApi.getAdminEventDetail(id)` agar draft event dan field `isStarted` terbaca lengkap.
   - Bila `!event.isStarted`, tampilkan banner status **"Event Belum Dimulai"** di bagian atas beserta tombol **"Mulai Event Sekarang"** agar operator proyektor dapat langsung mengaktifkan sesi.

4. **`ParticipantReportPage.tsx` (Baru)**:
   - Summary cards (Total Pendaftar, Terkonfirmasi, Sudah Check-In, Sudah Absen).
   - Filter dropdown Event, Search input, Tab kategori (`Semua`, `Sudah Check-In`, `Belum Check-In`, `Sudah Absen`, `Belum Absen`), dan Filter Status Pendaftaran.
   - Tabel informatif dengan `Badge` status pembayaran, status check-in + jam check-in, dan status absensi + jam absen.
   - Tombol **"Export Data (CSV)"** (`Download` icon) yang memanggil `adminApi.exportParticipantsCsv(activeFilters)` dan mengunduh file `.csv`.

5. **`UserManagementPage.tsx` (Baru)**:
   - Summary cards (Total User, Admin, Staff, User/Peserta).
   - Tab filter Role (`Semua`, `ADMIN`, `STAFF`, `USER`) dan Search bar.
   - Tabel user + modal form **Tambah User** / **Edit User** (Nama, Email, No. HP, Role, Password dengan toggle show/hide `Eye`/`EyeOff`) + modal konfirmasi hapus.

6. **`EventFormPage.tsx` (Opsi Input Link)**:
   - **Kartu Banner Event**: Tambah switch tab **"Upload File Gambar"** vs **"Input Link URL"** (`Upload` vs `Link2` icon). Pada mode Link URL, sediakan `<Input type="url" ... />` untuk URL gambar eksternal + live preview + validasi URL `http(s)://`.
   - **Kartu Informasi Dasar**: Tambah `<Input type="url" label="Link Terkait Event (Opsional)" ... />` untuk `eventLink` (Zoom/Meet, Maps, grup, atau website resmi acara) dengan validasi URL sisi klien.

7. **`EventDetailPage.tsx` & `DigitalTicketPage.tsx`**:
   - Pada `EventDetailPage.tsx`, tampilkan tombol/tautan **"Buka Tautan Acara"** (`ExternalLink` icon) jika `event.eventLink` tersedia.
   - Pada `DigitalTicketPage.tsx`:
     - Jika `!event.isStarted` (dan belum `endedAt`), nonaktifkan tombol **"Pindai QR Absensi Layar"** dan tampilkan info banner bahwa event belum dimulai oleh Admin sehingga check-in dan absensi belum dibuka.
     - Jika `event.endedAt`, tampilkan status event telah berakhir dan nonaktifkan tombol absensi.
     - Tampilkan tautan `event.eventLink` jika tersedia.

---

## 6. Edge Cases & Pertimbangan Keamanan

1. **Sanitasi CSV Formula Injection**: Nilai sel CSV yang diawali karakter `=`, `+`, `-`, `@`, `\t`, atau `\r` wajib diawali prefix petik tunggal (`'`) sebelum dibungkus tanda kutip ganda agar aman saat dibuka di Excel.
2. **Keamanan URL (`eventLink` & `bannerUrl`)**: Skema Zod dan React hanya mengizinkan URL dengan protokol `http://` atau `https://` (serta `/uploads/...` khusus `bannerUrl` hasil upload internal). Protokol berbahaya (`javascript:`, `data:text/html`, dll.) ditolak di backend dan dicegah saat render.
3. **Proteksi Lifecycle Start Event**:
   - Event `Draft` (`isPublished = false`) tidak boleh di-start oleh Admin (`400 EventNotPublishedError`).
   - Staff yang memindai tiket untuk event yang belum di-start Admin menerima pesan error `400 EventNotStartedError` yang jelas di layar `GateScannerPage`.
   - Peserta yang memindai QR proyektor ketika event belum di-start atau sudah di-end menerima pesan error `400` yang jelas.
4. **Proteksi Master Data User**:
   - `passwordHash` tidak pernah dikirim dalam response API manapun (`user.toJSON()`).
   - Admin tidak dapat menghapus akunnya sendiri yang sedang aktif login dan tidak dapat menurunkan role akunnya sendiri agar sistem tidak kehilangan satu-satunya Admin.
   - Penghapusan user yang sudah memiliki `eventsCreated` ditolak dengan pesan error informatif (`400 UserHasRelatedDataError`) agar integritas data event terjaga.
5. **Konflik Route Express (`/registrations/stats` & `/registrations/export` vs `/registrations/:id`)**:
   - Route `/registrations/stats` dan `/registrations/export` wajib didaftarkan **sebelum** `/registrations/:id` di `admin.routes.ts`.
6. **Backward Compatibility**:
   - `GET /api/admin/registrations` tetap mengembalikan array `IRegistrationListItem[]` pada property `data` sehingga `PaymentReviewPage` dan `VenuePresenterPage` tetap berjalan tanpa perubahan destruktif.
