export const config = {
  maxFileSizeMB: parseInt(process.env.MAX_FILE_SIZE_MB || "100", 10),
  maxUploadPerIpPerDay: parseInt(process.env.MAX_UPLOAD_PER_IP_PER_DAY || "20", 10),
  allowedExtensions: (
    process.env.ALLOWED_EXTENSIONS ||
    "jpg,jpeg,png,gif,webp,svg,mp4,webm,mov,avi,mp3,wav,ogg,pdf,doc,docx,xls,xlsx,ppt,pptx,txt,csv,json,xml,zip,rar,7z"
  ).split(","),
  blockedExtensions: (
    process.env.BLOCKED_EXTENSIONS || "exe,bat,cmd,sh,ps1,msi,dll,sys,com,vbs,wsh,wsf"
  ).split(","),
  appUrl: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
  appName: process.env.NEXT_PUBLIC_APP_NAME || "KWOCAG Cloud",
  adminUsername: process.env.ADMIN_USERNAME || "admin",
  adminPassword: process.env.ADMIN_PASSWORD || "admin123",
  telegramBotToken: process.env.TELEGRAM_BOT_TOKEN || "",
  telegramAdminChatId: process.env.TELEGRAM_ADMIN_CHAT_ID || "",
  telegramOtpExpiry: parseInt(process.env.TELEGRAM_OTP_EXPIRY_SECONDS || "300", 10),
  storageDriver: process.env.STORAGE_DRIVER || "local",
  storageLocalPath: process.env.STORAGE_LOCAL_PATH || "./uploads",
};

export const maxFileSizeBytes = config.maxFileSizeMB * 1024 * 1024;

export const expirationOptions = [
  { label: "30 Hari", value: "30d", days: 30 },
  { label: "90 Hari", value: "90d", days: 90 },
  { label: "1 Tahun", value: "1y", days: 365 },
  { label: "Permanent", value: "permanent", days: null },
] as const;

export type ExpirationValue = (typeof expirationOptions)[number]["value"];
