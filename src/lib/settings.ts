import { prisma } from "./prisma";

/**
 * Dynamic settings that admin can change from dashboard.
 * Falls back to env variables if not set in database.
 */

export interface AppSettings {
  siteName: string;
  telegramBotToken: string;
  telegramChatId: string;
  /**
   * Separate chat ID used for login/upload notifications.
   * Falls back to telegramChatId (the OTP chat) if not set, so existing
   * setups keep working without extra configuration.
   */
  telegramAlertChatId: string;
  allowedExtensions: string;
  maxFileSizeMB: string;
  maxUploadPerIpPerDay: string;
}

const DEFAULTS: Record<string, string> = {
  siteName: process.env.NEXT_PUBLIC_APP_NAME || "KWOCAG Cloud",
  telegramBotToken: process.env.TELEGRAM_BOT_TOKEN || "",
  telegramChatId: process.env.TELEGRAM_ADMIN_CHAT_ID || "",
  telegramAlertChatId: process.env.TELEGRAM_ALERT_CHAT_ID || "",
  allowedExtensions: "jpg,jpeg,png,gif,webp,mp4,webm,mov",
  maxFileSizeMB: process.env.MAX_FILE_SIZE_MB || "100",
  maxUploadPerIpPerDay: process.env.MAX_UPLOAD_PER_IP_PER_DAY || "20",
};

export async function getSetting(key: string): Promise<string> {
  try {
    const setting = await prisma.setting.findUnique({ where: { key } });
    return setting?.value ?? DEFAULTS[key] ?? "";
  } catch {
    return DEFAULTS[key] ?? "";
  }
}

export async function getAllSettings(): Promise<AppSettings> {
  try {
    const settings = await prisma.setting.findMany();
    const map = new Map<string, string>(settings.map((s: { key: string; value: string }) => [s.key, s.value]));

    const telegramChatId = map.get("telegramChatId") ?? DEFAULTS.telegramChatId;
    // If no dedicated alert chat is configured, fall back to the OTP chat.
    const telegramAlertChatId =
      map.get("telegramAlertChatId") || DEFAULTS.telegramAlertChatId || telegramChatId;

    return {
      siteName: map.get("siteName") ?? DEFAULTS.siteName,
      telegramBotToken: map.get("telegramBotToken") ?? DEFAULTS.telegramBotToken,
      telegramChatId,
      telegramAlertChatId,
      allowedExtensions: map.get("allowedExtensions") ?? DEFAULTS.allowedExtensions,
      maxFileSizeMB: map.get("maxFileSizeMB") ?? DEFAULTS.maxFileSizeMB,
      maxUploadPerIpPerDay: map.get("maxUploadPerIpPerDay") ?? DEFAULTS.maxUploadPerIpPerDay,
    };
  } catch {
    return {
      siteName: DEFAULTS.siteName,
      telegramBotToken: DEFAULTS.telegramBotToken,
      telegramChatId: DEFAULTS.telegramChatId,
      telegramAlertChatId: DEFAULTS.telegramAlertChatId || DEFAULTS.telegramChatId,
      allowedExtensions: DEFAULTS.allowedExtensions,
      maxFileSizeMB: DEFAULTS.maxFileSizeMB,
      maxUploadPerIpPerDay: DEFAULTS.maxUploadPerIpPerDay,
    };
  }
}

/**
 * Settings that are safe to expose to the public homepage (no secrets).
 * Used so that when admin changes max file size / allowed types in the
 * dashboard, the public upload page reflects it immediately.
 */
export interface PublicSettings {
  siteName: string;
  allowedExtensions: string;
  maxFileSizeMB: number;
  maxUploadPerIpPerDay: number;
}

export async function getPublicSettings(): Promise<PublicSettings> {
  const settings = await getAllSettings();
  return {
    siteName: settings.siteName,
    allowedExtensions: settings.allowedExtensions,
    maxFileSizeMB: parseInt(settings.maxFileSizeMB, 10) || 100,
    maxUploadPerIpPerDay: parseInt(settings.maxUploadPerIpPerDay, 10) || 20,
  };
}

export async function setSetting(key: string, value: string): Promise<void> {
  await prisma.setting.upsert({
    where: { key },
    update: { value },
    create: { key, value },
  });
}

export async function setSettings(settings: Partial<AppSettings>): Promise<void> {
  const entries = Object.entries(settings).filter(([, v]) => v !== undefined);
  await Promise.all(
    entries.map(([key, value]) =>
      prisma.setting.upsert({
        where: { key },
        update: { value: value! },
        create: { key, value: value! },
      })
    )
  );
}
