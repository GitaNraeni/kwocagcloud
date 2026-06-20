# 📚 Dokumentasi Lengkap — KWOCAG Cloud

Dokumen ini menjelaskan semua fitur, cara setup, dan cara kerja KWOCAG Cloud secara
lengkap — termasuk seluruh fitur baru yang ditambahkan pada update ini.

Daftar isi:
1. [Apa yang Baru di Update Ini](#1-apa-yang-baru-di-update-ini)
2. [Setup dari Awal](#2-setup-dari-awal)
3. [Sistem Dua Link (Media + Statistik)](#3-sistem-dua-link-media--statistik)
4. [Full Preview Link](#4-full-preview-link)
5. [Live Settings (Ukuran File, Ekstensi, dst)](#5-live-settings)
6. [Dialog Konfirmasi Custom](#6-dialog-konfirmasi-custom)
7. [Admin Dashboard](#7-admin-dashboard)
8. [Login Admin & OTP Telegram (dan fix bug "harus login 2x")](#8-login-admin--otp-telegram)
9. [Notifikasi Telegram (Login Alert & Upload Alert)](#9-notifikasi-telegram)
10. [Rate Limit / Batas Upload per IP per Hari](#10-rate-limit)
11. [Cleanup File Expired (Hard Delete)](#11-cleanup-file-expired)
12. [API Reference](#12-api-reference)
13. [Struktur Folder](#13-struktur-folder)
14. [Troubleshooting](#14-troubleshooting)
15. [Deployment ke Production](#15-deployment-ke-production)

---

## 1. Apa yang Baru di Update Ini

| # | Fitur | Status |
|---|-------|--------|
| 1 | Setiap upload menghasilkan **2 link**: link akses media + link statistik privat | ✅ |
| 2 | Link **full preview** (`/f/slug/p`) — media polos tanpa tombol apapun | ✅ |
| 3 | Ukuran maks file & ekstensi yang diizinkan **live** dari dashboard ke halaman utama | ✅ |
| 4 | Semua `alert()`/`confirm()` browser diganti dialog custom (sesuai tema dark) | ✅ |
| 5 | Dashboard admin: kolom durasi/sisa waktu, IP, data **realtime** (auto-refresh), paginasi 10/halaman | ✅ |
| 6 | Hapus file & cleanup expired sekarang **benar-benar menghapus** (file di disk + baris di DB) | ✅ |
| 7 | OTP login disimpan di database (bukan memory) → **tidak perlu login 2x lagi** | ✅ |
| 8 | Notifikasi Telegram terpisah untuk **login alert** & **upload alert** (lengkap dengan IP) | ✅ |
| 9 | Rate limit per IP per hari sekarang memakai **nilai live** dari Settings, bukan `.env` statis | ✅ |
| 10 | Dokumentasi lengkap (file ini) | ✅ |

---

## 2. Setup dari Awal

### 2.1 Install dependency

```bash
npm install
```

### 2.2 Siapkan `.env`

```bash
cp .env.example .env
```

Isi minimal yang wajib diisi:

```env
DATABASE_URL="postgresql://user:pass@host:5432/db"
ADMIN_USERNAME="admin"
ADMIN_PASSWORD="ganti_dengan_password_kuat"
TELEGRAM_BOT_TOKEN="123456789:ABCdefGHI..."
TELEGRAM_ADMIN_CHAT_ID="123456789"
# Opsional — kalau dikosongkan, notifikasi login/upload akan dikirim
# ke TELEGRAM_ADMIN_CHAT_ID yang sama
TELEGRAM_ALERT_CHAT_ID=""
NEXT_PUBLIC_APP_URL="http://localhost:3000"
```

### 2.3 Generate Prisma Client & jalankan migrasi

Karena update ini menambah kolom baru (`statsToken`) dan tabel baru (`AdminOtp`),
jalankan:

```bash
npx prisma generate
npx prisma migrate deploy
```

> Migrasi `20260620100000_stats_token_and_otp` sudah disiapkan secara manual di
> `prisma/migrations/`. Kalau database kamu sudah punya data lama, migrasi ini
> akan otomatis mengisi `statsToken` acak untuk semua file yang sudah ada
> sebelum mengunci kolomnya jadi `NOT NULL` — jadi aman dijalankan tanpa
> kehilangan data.

Kalau kamu pakai `prisma migrate dev` di lokal (development), Prisma akan
mendeteksi migrasi manual ini dan langsung apply tanpa minta generate ulang.

### 2.4 Jalankan

```bash
npm run dev
```

Buka `http://localhost:3000`.

---

## 3. Sistem Dua Link (Media + Statistik)

Setiap kali ada yang upload file, sistem sekarang membuatkan **2 link berbeda**:

| Link | Contoh | Fungsi |
|------|--------|--------|
| **Link Akses Media** | `https://domain.com/f/abc123` | Link yang dibagikan ke orang lain. Menampilkan preview file + tombol Download. |
| **Link Statistik** | `https://domain.com/s/Xy9kLm...` | Link **privat** milik uploader. Dipakai untuk memantau jumlah views/downloads, melihat masa aktif, dan mengambil ulang link media kapan saja. |

**Kenapa dipisah?** Link statistik memakai token rahasia 24 karakter
(`statsToken`) yang berbeda dari slug publik (`slug`), supaya orang yang cuma
punya link media (yang dibagikan ke publik) tidak bisa menebak/mengakses
halaman statistik milik orang lain.

Setelah upload, kedua link ini ditampilkan di halaman hasil upload, masing-masing
dengan tombol **Copy Link** sendiri. Halaman statistik (`/s/[token]`) juga
auto-refresh setiap 15 detik supaya angka views/downloads selalu terbaru tanpa
perlu reload manual.

Implementasi:
- Skema: `prisma/schema.prisma` — field `statsToken` di model `File`
- Generator token: `src/lib/utils.ts` → `generateStatsToken()`
- API publik (tanpa increment views/downloads): `src/app/api/file/stats/[token]/route.ts`
- Halaman: `src/app/s/[token]/page.tsx` + `src/components/stats-viewer.tsx`
- Hasil upload menampilkan dua link: `src/components/upload-section.tsx`

---

## 4. Full Preview Link

Selain link akses media biasa (yang ada tombol Download, Copy, dst), sekarang
ada juga **full preview** — halaman yang isinya cuma media itu sendiri, tanpa
header, tanpa tombol apapun:

```
https://domain.com/f/[slug]/p
```

Cocok untuk di-embed atau dibagikan ke orang yang cuma mau lihat isi filenya
tanpa UI tambahan. Tombol "Lihat Full" (ikon perbesar) tersedia di:
- Halaman hasil upload
- Halaman viewer `/f/[slug]` (action bar bawah)
- Halaman statistik `/s/[token]`

Implementasi: `src/app/f/[slug]/p/page.tsx` + `src/components/full-preview.tsx`

---

## 5. Live Settings

Sebelumnya, kalau admin mengubah "Maks ukuran file" atau "Ekstensi yang
diizinkan" di dashboard, halaman utama **tidak ikut berubah** karena nilainya
dibaca langsung dari `.env` yang statis. Sekarang:

- Endpoint publik baru `GET /api/settings/public` mengembalikan setting yang
  aman untuk ditampilkan ke publik (nama situs, ekstensi yang diizinkan, maks
  ukuran file, maks upload per IP per hari) — **tanpa** bocorin token bot,
  password, dll.
- `src/components/upload-section.tsx` memanggil endpoint ini saat halaman
  dibuka, lalu memakai nilainya untuk:
  - Validasi ukuran file di dropzone (`maxSize`)
  - Filter tipe file yang bisa dipilih (`accept`)
  - Teks "Maks XXX MB" yang ditampilkan ke user
- Endpoint upload (`/api/upload`) juga divalidasi ulang di server pakai nilai
  live yang sama — jadi validasi di client **dan** server selalu konsisten
  dengan apa yang diset admin, bukan nilai `.env` lama.

Begitu admin klik **Simpan Pengaturan** di dashboard, perubahan langsung
berlaku di halaman utama tanpa perlu redeploy atau restart server.

---

## 6. Dialog Konfirmasi Custom

Semua `window.confirm()` dan `window.alert()` bawaan browser (yang tampilannya
norak dan tidak konsisten dengan tema dark aplikasi) sudah diganti dengan
dialog custom:

- **Toast notification** (sudah ada sebelumnya) — dipakai untuk notifikasi
  sukses/error singkat. Implementasi: `src/components/ui/toast.tsx`
- **Confirm dialog** (baru) — dipakai untuk konfirmasi aksi yang merusak
  data (hapus file, cleanup). Implementasi: `src/components/ui/confirm-dialog.tsx`

Cara pakai di komponen manapun:

```tsx
import { useConfirm } from "@/components/ui/confirm-dialog";

function MyComponent() {
  const confirm = useConfirm();

  const handleDelete = async () => {
    const ok = await confirm({
      title: "Hapus file ini?",
      description: "Aksi ini tidak bisa dibatalkan.",
      confirmText: "Ya, Hapus",
      variant: "destructive",
    });
    if (!ok) return;
    // lanjutkan proses hapus...
  };
}
```

`ConfirmProvider` sudah dipasang sekali di `src/app/layout.tsx`, jadi
`useConfirm()` bisa dipakai di komponen client manapun di seluruh aplikasi.

---

## 7. Admin Dashboard

Perubahan di dashboard (`/admin/dashboard`):

- **Kolom Durasi** — menampilkan sisa waktu sampai expired (`"12 hari lagi"`,
  `"3 jam lagi"`, `"Permanent"`, atau `"Kadaluarsa"`) memakai
  `formatRemaining()` dari `src/lib/utils.ts`.
- **Kolom IP** — selalu terlihat (sebelumnya tersembunyi di layar kecil).
- **Realtime** — daftar file & kartu statistik auto-refresh setiap 8 detik
  selagi tab dashboard terbuka, ditandai badge hijau "Realtime" di header.
- **Paginasi** — 10 file per halaman (bisa diubah via konstanta `PAGE_LIMIT`
  di `src/app/admin/dashboard/page.tsx`), dengan tombol Prev/Next dan info
  "Menampilkan X-Y dari Z file".
- **Hapus file** & **Cleanup** sekarang memakai dialog konfirmasi custom
  (bukan `confirm()` browser), dan keduanya **benar-benar menghapus** data
  (lihat bagian [11](#11-cleanup-file-expired)).
- **Edit masa aktif** file langsung dari tabel (dropdown per baris: 30
  Hari / 90 Hari / 1 Tahun / Permanent).
- **Copy link statistik** per file (ikon grafik di kolom Aksi) — supaya
  admin juga bisa mengambil link statistik kalau perlu kirim ulang ke
  uploader.
- **Tab Settings**: sekarang ada field tambahan **"Chat ID untuk
  Notifikasi"** (lihat bagian 9), dan semua field (nama situs, bot token,
  chat ID, ekstensi, ukuran maks, limit upload) tersimpan & langsung
  berlaku.

---

## 8. Login Admin & OTP Telegram

### Bug lama: "harus login 2 kali"

Sebelumnya, kode OTP disimpan di **memory JavaScript** (`Map` biasa) di
server. Masalahnya:

- Di mode development, setiap kali ada perubahan file, Next.js melakukan
  *hot-reload* yang **mereset memory module** — jadi OTP yang baru saja
  dikirim ke Telegram langsung hilang dari server sebelum sempat diverifikasi.
- Di production (terutama serverless/edge), tiap request bisa ditangani oleh
  instance server yang berbeda-beda — instance yang menerima `verify-otp`
  belum tentu instance yang sama dengan yang menyimpan OTP saat `login`.

Hasilnya: OTP "kadaluarsa" padahal baru dikirim, dan admin harus login ulang
dari awal.

### Perbaikan

OTP sekarang disimpan di **database** (tabel `AdminOtp`), bukan memory:

- `src/lib/telegram-otp.ts` — `sendTelegramOtp()` menulis OTP ke DB,
  `verifyOtp()` membaca dari DB dan langsung menghapusnya setelah dipakai
  (sekali pakai, tidak bisa replay).
- Karena disimpan di DB, OTP tetap valid walaupun server restart, hot-reload,
  atau request ditangani instance server yang berbeda.
- OTP yang sudah expired otomatis dibersihkan saat proses cleanup berjalan
  (`cleanupExpiredOtps()` dipanggil dari `cleanupExpiredFiles()`).

Alur login tetap sama dari sisi user (2 langkah: kredensial → OTP), cuma
penyimpanan di belakangnya yang diperbaiki.

---

## 9. Notifikasi Telegram

Selain OTP untuk login, sekarang ada 2 jenis notifikasi otomatis ke Telegram,
dikirim lewat bot yang sama tapi bisa diarahkan ke **chat ID yang berbeda**
(diset di Settings → "Chat ID untuk Notifikasi"):

### Login Alert
Dikirim setiap ada **percobaan login**, baik berhasil maupun gagal:

```
✅ KWOCAG Cloud - Login berhasil

🕒 Waktu: 20/06/2026 14.32.10 WIB
🌐 IP: 103.xx.xx.xx
💻 Device: Mozilla/5.0 (Windows NT 10.0...)
```

```
⚠️ KWOCAG Cloud - Login gagal

🕒 Waktu: 20/06/2026 14.30.02 WIB
🌐 IP: 103.xx.xx.xx
💻 Device: Mozilla/5.0 (Windows NT 10.0...)
❗ Alasan: Username/password salah
```

### Upload Alert
Dikirim setiap ada file baru diupload:

```
📤 KWOCAG Cloud - File Baru Diupload

📄 Nama: foto-liburan.jpg
📦 Ukuran: 2.4 MB
🗂 Tipe: image/jpeg
🌐 IP Uploader: 103.xx.xx.xx
🕒 Waktu: 20/06/2026 14.35.00 WIB
🔗 Link: https://domain.com/f/abc123
```

Implementasi: `src/lib/telegram-notify.ts` (`sendLoginAlert`,
`sendUploadAlert`). Dipanggil secara **fire-and-forget** (`.catch(() => {})`)
dari `src/app/api/admin/login/route.ts`, `verify-otp/route.ts`, dan
`src/app/api/upload/route.ts` — artinya kalau pengiriman notifikasi gagal
(misal token salah), proses login/upload tetap jalan normal, tidak ikut error.

> Jika field "Chat ID untuk Notifikasi" dikosongkan di Settings, notifikasi
> akan otomatis dikirim ke Admin Chat ID (chat yang sama dipakai untuk OTP).

---

## 10. Rate Limit

Setiap IP dibatasi jumlah upload per hari (default 20x/hari, bisa diubah di
Settings → "Maks upload/IP/hari").

**Bug yang diperbaiki:** sebelumnya fungsi pengecekan rate limit
(`checkRateLimit`) selalu memakai nilai dari `.env` (`MAX_UPLOAD_PER_IP_PER_DAY`)
dan **mengabaikan** nilai yang sudah diubah admin di dashboard. Jadi walaupun
admin set limit jadi 5x/hari di Settings, sistem tetap memakai 20x/hari dari
`.env`.

Sekarang `src/lib/rate-limit.ts` menerima parameter `limit` yang dikirim dari
`src/app/api/upload/route.ts`, diambil langsung dari `getAllSettings()` (nilai
live di database) setiap kali ada request upload. Begitu admin mengubah
limit di dashboard, perubahan langsung berlaku di upload berikutnya.

Cara kerja: dihitung berdasarkan jumlah baris `File` dengan `uploadIp` yang
sama dan `createdAt` di hari yang sama (00:00–23:59 waktu server). Kalau sudah
mencapai limit, request upload ditolak dengan status `429` dan pesan yang
menyebutkan berapa banyak yang sudah dipakai (`used/limit`).

---

## 11. Cleanup File Expired (Hard Delete)

**Sebelumnya:** baik tombol "Hapus" per file maupun tombol "Cleanup" di
dashboard hanya melakukan **soft delete** — mengisi kolom `deletedAt` di
database, tapi:
- File fisik di disk **tidak ikut terhapus** (storage tetap penuh)
- Baris di database **tetap ada** (cuma disembunyikan dari listing)

**Sekarang:** keduanya melakukan **hard delete** sungguhan:
1. File dihapus dari disk (`storage.delete(file.storagePath)`)
2. Baris dihapus permanen dari database (`prisma.file.delete(...)`)

Implementasi:
- Hapus 1 file: `DELETE /api/admin/files/[id]` →
  `src/app/api/admin/files/[id]/route.ts`
- Cleanup massal file expired: `POST /api/admin/cleanup` →
  `src/lib/cron-cleanup.ts` (`cleanupExpiredFiles()`)

⚠️ **Karena ini hard delete, aksi ini tidak bisa dibatalkan.** Itulah sebabnya
sekarang dipasang dialog konfirmasi custom (lihat bagian 6) sebelum file
benar-benar dihapus.

Cleanup juga bisa dijalankan otomatis lewat cron (lihat README.md bagian
"Cron Job"), atau lewat tombol manual "Cleanup" di dashboard.

---

## 12. API Reference

### Publik (tanpa auth)

| Method | Endpoint | Keterangan |
|--------|----------|------------|
| `POST` | `/api/upload` | Upload file, return `{ url, statsUrl, slug, statsToken, ... }` |
| `GET` | `/api/file/[slug]/info` | Info file untuk halaman viewer (increment `views`) |
| `GET` | `/api/file/[slug]` | Serve file (inline, untuk `<img>`/`<video>`) |
| `GET` | `/api/file/[slug]/download` | Force download (increment `downloads`) |
| `GET` | `/api/file/stats/[token]` | Info file untuk halaman statistik (**tidak** increment views/downloads) |
| `GET` | `/api/settings/public` | Setting publik: `siteName`, `allowedExtensions`, `maxFileSizeMB`, `maxUploadPerIpPerDay` |

### Admin (butuh header `Authorization: Bearer <token>`)

| Method | Endpoint | Keterangan |
|--------|----------|------------|
| `POST` | `/api/admin/login` | Step 1: validasi username/password, kirim OTP |
| `POST` | `/api/admin/verify-otp` | Step 2: verifikasi OTP, terima token |
| `GET` | `/api/admin/stats` | Statistik agregat (total file, storage, views, dst) |
| `GET` | `/api/admin/files` | List file dengan filter `search`, `type`, `status`, paginasi `page`/`limit` |
| `DELETE` | `/api/admin/files/[id]` | Hard delete 1 file |
| `PATCH` | `/api/admin/files/[id]` | Ubah masa aktif file |
| `POST` | `/api/admin/cleanup` | Hard delete semua file expired |
| `GET` | `/api/admin/settings` | Ambil semua setting (termasuk yang sensitif, hanya untuk admin) |
| `PUT` | `/api/admin/settings` | Update setting |

### Cron

| Method | Endpoint | Keterangan |
|--------|----------|------------|
| `GET`/`POST` | `/api/cron/cleanup` | Trigger cleanup dari external cron service (butuh `Authorization: Bearer <ADMIN_PASSWORD>`) |

---

## 13. Struktur Folder (yang baru ditambahkan)

```
src/
├── app/
│   ├── f/[slug]/
│   │   ├── page.tsx
│   │   └── p/page.tsx              ← BARU: full preview
│   ├── s/[token]/page.tsx          ← BARU: halaman statistik
│   └── api/
│       ├── file/stats/[token]/route.ts   ← BARU
│       └── settings/public/route.ts      ← BARU
├── components/
│   ├── full-preview.tsx            ← BARU
│   ├── stats-viewer.tsx            ← BARU
│   └── ui/confirm-dialog.tsx       ← BARU
└── lib/
    └── telegram-notify.ts          ← BARU
prisma/
└── migrations/20260620100000_stats_token_and_otp/migration.sql   ← BARU
```

Lihat `README.md` untuk struktur folder lengkap.

---

## 14. Troubleshooting

**"OTP salah atau sudah kadaluarsa" terus padahal baru kirim**
→ Pastikan kamu sudah menjalankan migrasi terbaru (`npx prisma migrate deploy`)
sehingga tabel `AdminOtp` ada di database. Tanpa tabel ini, sistem akan error
(cek log server).

**Notifikasi Telegram tidak terkirim**
→ Pastikan `TELEGRAM_BOT_TOKEN` dan chat ID valid, dan kamu sudah pernah kirim
`/start` ke bot dari akun Telegram chat ID tersebut (bot tidak bisa mengirim
pesan duluan ke chat yang belum pernah berinteraksi dengannya).

**Ubah ukuran maks file di Settings tidak berubah di halaman utama**
→ Pastikan kamu klik "Simpan Pengaturan" sampai muncul toast sukses, lalu
refresh halaman utama (`/api/settings/public` di-fetch saat halaman
dimuat, bukan live-push).

**File yang sudah dihapus di dashboard masih ada di disk**
→ Kalau ini terjadi pada file yang dihapus **sebelum** update ini (saat masih
soft-delete), file lama tersebut perlu dibersihkan manual sekali, karena
soft-delete lama tidak menghapus file fisik. Setelah update ini, fitur cleanup
& hapus file sudah hard-delete sehingga tidak akan terulang.

**Limit upload per IP tidak sesuai yang diset di Settings**
→ Pastikan kamu pakai versi terbaru kode ini — bug rate limit yang memakai
nilai `.env` statis sudah diperbaiki di update ini (lihat bagian 10).

---

## 15. Deployment ke Production

1. Set semua environment variable di platform hosting (Vercel/Railway/dll),
   termasuk `TELEGRAM_ALERT_CHAT_ID` kalau mau notifikasi ke chat berbeda.
2. Jalankan `npx prisma migrate deploy` saat build/deploy (bukan
   `migrate dev`).
3. Pastikan `STORAGE_DRIVER=local` hanya dipakai kalau disk hosting kamu
   persistent (kalau pakai serverless/ephemeral filesystem seperti Vercel,
   ganti ke S3/R2 — lihat komentar di `src/lib/storage.ts` untuk pola
   penambahan driver baru).
4. Setup cron eksternal (misal [cron-job.org](https://cron-job.org) atau
   GitHub Actions scheduled workflow) untuk memanggil `GET /api/cron/cleanup`
   secara berkala, supaya file expired dibersihkan otomatis walau dashboard
   tidak dibuka.
5. Pastikan bot Telegram sudah aktif dan chat ID sudah benar sebelum
   mengandalkan 2FA untuk login admin di production.
