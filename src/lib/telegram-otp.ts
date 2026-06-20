import { config } from "./config";
import { getSetting } from "./settings";
import { prisma } from "./prisma";

function generateOtp(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

/**
 * Send OTP code to admin via Telegram Bot.
 * Reads bot token and chat ID from database settings first, falls back to env.
 *
 * The OTP itself is stored in the database (AdminOtp table) rather than an
 * in-memory Map. An in-memory store gets wiped on every dev-server
 * hot-reload and on every cold start of a serverless function instance,
 * which is exactly why OTPs used to "kadaluarsa" right after being sent and
 * forced a second login attempt. Persisting to Postgres fixes that.
 */
export async function sendTelegramOtp(
  sessionId: string,
  meta?: { ip?: string; userAgent?: string }
): Promise<boolean> {
  // Try database settings first, fallback to env config
  const botToken = (await getSetting("telegramBotToken")) || config.telegramBotToken;
  const chatId = (await getSetting("telegramChatId")) || config.telegramAdminChatId;
  const otpExpiry = config.telegramOtpExpiry;

  if (!botToken || !chatId) {
    console.error("Telegram bot token or chat ID not configured");
    return false;
  }

  const code = generateOtp();
  const expiresAt = new Date(Date.now() + otpExpiry * 1000);

  // Persist OTP (upsert in case of retry with same sessionId)
  await prisma.adminOtp.upsert({
    where: { sessionId },
    update: {
      code,
      expiresAt,
      used: false,
      ip: meta?.ip,
      userAgent: meta?.userAgent,
    },
    create: {
      sessionId,
      code,
      expiresAt,
      ip: meta?.ip,
      userAgent: meta?.userAgent,
    },
  });

  // Send via Telegram Bot API
  const siteName = (await getSetting("siteName")) || config.appName;
  const message =
    `🔐 *${siteName} Admin Login*\n\n` +
    `Kode OTP kamu: \`${code}\`\n\n` +
    `⏱ Berlaku ${Math.floor(otpExpiry / 60)} menit.\n` +
    `⚠️ Jangan bagikan kode ini ke siapapun.`;

  try {
    const res = await fetch(
      `https://api.telegram.org/bot${botToken}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text: message,
          parse_mode: "Markdown",
        }),
      }
    );

    if (!res.ok) {
      const err = await res.json();
      console.error("Telegram API error:", err);
      return false;
    }

    return true;
  } catch (error) {
    console.error("Failed to send Telegram OTP:", error);
    return false;
  }
}

/**
 * Verify OTP code against the persisted store.
 */
export async function verifyOtp(sessionId: string, code: string): Promise<boolean> {
  const entry = await prisma.adminOtp.findUnique({ where: { sessionId } });

  if (!entry) return false;
  if (entry.used) return false;
  if (new Date() > entry.expiresAt) {
    await prisma.adminOtp.delete({ where: { sessionId } }).catch(() => {});
    return false;
  }
  if (entry.code !== code) return false;

  // Mark as used / remove so it can't be replayed
  await prisma.adminOtp.delete({ where: { sessionId } }).catch(() => {});

  return true;
}

/**
 * Cleanup expired OTPs. Safe to call periodically (e.g. from the cleanup
 * cron) - not required for correctness since verifyOtp already checks
 * expiry, but keeps the table small.
 */
export async function cleanupExpiredOtps(): Promise<void> {
  await prisma.adminOtp.deleteMany({
    where: { expiresAt: { lt: new Date() } },
  });
}
