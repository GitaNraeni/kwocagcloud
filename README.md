# KWOCAG Cloud

Platform upload file modern dengan link shareable. Upload file/foto/video/dokumen dan dapatkan link instan.

> 📚 **Dokumentasi lengkap (semua fitur, troubleshooting, API reference):** lihat [`DOCUMENTATION.md`](./DOCUMENTATION.md)

## Tech Stack

- **Framework:** Next.js 14 (App Router)
- **Language:** TypeScript
- **Styling:** Tailwind CSS + Shadcn UI
- **Database:** PostgreSQL + Prisma ORM
- **Animation:** Framer Motion
- **Icons:** Lucide React
- **2FA:** Telegram Bot OTP

## Fitur

- Upload file drag & drop
- **2 link per upload:** link akses media (publik) + link statistik privat (lihat [`DOCUMENTATION.md`](./DOCUMENTATION.md#3-sistem-dua-link-media--statistik))
- **Full preview link** (`/f/slug/p`) — media polos tanpa tombol apapun
- Pilihan masa aktif: 30 Hari, 90 Hari, 1 Tahun, Permanent
- Preview gambar, video
- Rate limit per IP **live dari Settings** (bukan `.env` statis)
- Validasi file type & size **live dari Settings**, langsung berlaku di halaman utama
- Admin dashboard dengan statistik, realtime auto-refresh, paginasi, IP & durasi terlihat
- Hapus file & cleanup expired = **hard delete** sungguhan (disk + database)
- Dialog konfirmasi & notifikasi custom (bukan `alert()`/`confirm()` browser)
- **Admin login: Username + Password + 2FA Telegram OTP** (OTP persisten di DB, anti "harus login 2x")
- **Notifikasi Telegram** untuk login alert & upload alert (chat ID bisa berbeda dari OTP)
- Auto cleanup file expired
- Mobile-first responsive design

## Setup & Installation

### 1. Clone & Install

```bash
npm install
```

### 2. Setup Environment

Copy `.env.example` ke `.env` dan sesuaikan:

```bash
cp .env.example .env
```

Edit `.env`:
```env
# Database (pilih salah satu provider)
DATABASE_URL="postgresql://postgres:password@localhost:5432/kwocag_cloud?schema=public"

# Admin credentials
ADMIN_USERNAME="admin"
ADMIN_PASSWORD="your_secure_password"

# Telegram 2FA
TELEGRAM_BOT_TOKEN="123456789:ABCdefGHIjklMNOpqrsTUVwxyz"
TELEGRAM_ADMIN_CHAT_ID="123456789"
# Opsional, untuk login alert & upload alert (kosongkan untuk pakai chat id di atas)
TELEGRAM_ALERT_CHAT_ID=""
TELEGRAM_OTP_EXPIRY_SECONDS=300

# App
NEXT_PUBLIC_APP_URL="http://localhost:3000"
MAX_FILE_SIZE_MB=100
MAX_UPLOAD_PER_IP_PER_DAY=20
```

### 3. Setup Telegram Bot (2FA)

1. Buka Telegram, cari **@BotFather**
2. Kirim `/newbot`, ikuti instruksi, dapatkan **Bot Token**
3. Cari **@userinfobot** atau **@getmyid_bot**, kirim `/start` untuk dapatkan **Chat ID** kamu
4. Masukkan ke `.env`:
   ```
   TELEGRAM_BOT_TOKEN="token_dari_botfather"
   TELEGRAM_ADMIN_CHAT_ID="chat_id_kamu"
   ```
5. Kirim pesan apapun ke bot kamu agar bot bisa mengirim pesan balik

### 4. Setup Database

Pilihan database PostgreSQL gratis:

| Provider | Free Tier | Link |
|----------|-----------|------|
| **Neon** | 0.5 GB, serverless | [neon.tech](https://neon.tech) |
| **Supabase** | 500 MB | [supabase.com](https://supabase.com) |
| **Railway** | $5 credit/bulan | [railway.app](https://railway.app) |
| **Vercel Postgres** | 256 MB | [vercel.com](https://vercel.com) |
| **Local** | Unlimited | Install PostgreSQL |

Contoh format `DATABASE_URL`:
```
# Neon
postgresql://user:pass@ep-xxx.ap-southeast-1.aws.neon.tech/kwocag_cloud?sslmode=require

# Supabase
postgresql://postgres.xxxx:password@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres?pgbouncer=true

# Railway
postgresql://postgres:xxxx@containers-us-west-xxx.railway.app:5432/railway

# Local
postgresql://postgres:password@localhost:5432/kwocag_cloud?schema=public
```

Jalankan migrasi (sudah termasuk tabel `AdminOtp` & kolom `statsToken` baru):
```bash
npx prisma generate
npx prisma migrate deploy
```
> Detail lengkap kenapa migrasi ini perlu dijalankan, lihat [`DOCUMENTATION.md`](./DOCUMENTATION.md#2-setup-dari-awal).

### 5. Run Development Server

```bash
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000)

### 6. Admin Dashboard

1. Akses [http://localhost:3000/admin](http://localhost:3000/admin)
2. Masukkan **username** dan **password** dari `.env`
3. Kode OTP 6 digit akan dikirim ke **Telegram** kamu
4. Masukkan kode OTP → Login berhasil

## Alur Login Admin (2FA)

```
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────┐
│  Username +     │────▶│  Kirim OTP ke    │────▶│  Input OTP      │
│  Password       │     │  Telegram Bot    │     │  → Login OK     │
└─────────────────┘     └──────────────────┘     └─────────────────┘
```

## Cron Job (Cleanup Expired Files)

### Option 1: Manual via npm script
```bash
npm run cron:cleanup
```

### Option 2: Via API (untuk external cron service)
```
GET /api/cron/cleanup
Authorization: Bearer YOUR_ADMIN_PASSWORD
```

### Option 3: Setup system cron
```bash
0 * * * * curl -H "Authorization: Bearer YOUR_PASSWORD" http://localhost:3000/api/cron/cleanup
```

## Struktur Folder

```
kwocag-cloud/
├── prisma/
│   ├── schema.prisma
│   └── migrations/
│       ├── 20260526100827_init/
│       └── 20260620100000_stats_token_and_otp/   ← BARU
├── src/
│   ├── app/
│   │   ├── admin/
│   │   │   ├── dashboard/page.tsx
│   │   │   └── page.tsx (login 2FA)
│   │   ├── api/
│   │   │   ├── admin/
│   │   │   │   ├── cleanup/route.ts
│   │   │   │   ├── files/[id]/route.ts
│   │   │   │   ├── files/route.ts
│   │   │   │   ├── login/route.ts (step 1)
│   │   │   │   ├── verify-otp/route.ts (step 2)
│   │   │   │   ├── settings/route.ts
│   │   │   │   └── stats/route.ts
│   │   │   ├── cron/cleanup/route.ts
│   │   │   ├── file/
│   │   │   │   ├── [slug]/info/route.ts
│   │   │   │   ├── [slug]/download/route.ts
│   │   │   │   ├── [slug]/route.ts
│   │   │   │   └── stats/[token]/route.ts        ← BARU
│   │   │   ├── settings/public/route.ts           ← BARU
│   │   │   └── upload/route.ts
│   │   ├── f/[slug]/
│   │   │   ├── page.tsx
│   │   │   └── p/page.tsx                          ← BARU (full preview)
│   │   ├── s/[token]/page.tsx                      ← BARU (link statistik)
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── components/
│   │   ├── ui/
│   │   │   ├── button.tsx
│   │   │   ├── confirm-dialog.tsx                  ← BARU
│   │   │   ├── toast.tsx
│   │   │   ├── toaster.tsx
│   │   │   └── use-toast.ts
│   │   ├── file-viewer.tsx
│   │   ├── full-preview.tsx                        ← BARU
│   │   ├── stats-viewer.tsx                        ← BARU
│   │   ├── header.tsx
│   │   └── upload-section.tsx
│   └── lib/
│       ├── admin-auth.ts
│       ├── config.ts
│       ├── cron-cleanup.ts
│       ├── prisma.ts
│       ├── rate-limit.ts
│       ├── settings.ts
│       ├── storage.ts
│       ├── telegram-notify.ts                      ← BARU
│       ├── telegram-otp.ts
│       ├── utils.ts
│       └── validation.ts
├── uploads/
├── .env.example
├── .gitignore
├── DOCUMENTATION.md                                 ← BARU
├── next.config.js
├── package.json
├── postcss.config.js
├── tailwind.config.ts
└── tsconfig.json
```

## Production Deployment

1. Set semua environment variables
2. Gunakan PostgreSQL production database
3. Setup cron job untuk cleanup
4. Pastikan Telegram Bot sudah aktif
5. Untuk storage, bisa diganti ke S3/R2 dengan mengubah `STORAGE_DRIVER`

## License

MIT
