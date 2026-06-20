import { config } from "./config";
import { getAllSettings } from "./settings";

/**
 * Sends a plain notification message via the same Telegram bot used for
 * OTP, but to the (optionally different) alert chat ID. Used for login
 * alerts and upload alerts so the admin can monitor activity in real time.
 *
 * This never throws - notification failures must not break the actual
 * login/upload flow.
 */
async function sendTelegramMessage(text: string): Promise<boolean> {
  try {
    const settings = await getAllSettings();
    const botToken = settings.telegramBotToken || config.telegramBotToken;
    const chatId = settings.telegramAlertChatId || config.telegramAdminChatId;

    if (!botToken || !chatId) return false;

    const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: "Markdown",
        disable_web_page_preview: true,
      }),
    });

    return res.ok;
  } catch (error) {
    console.error("Failed to send Telegram alert:", error);
    return false;
  }
}

function escapeMd(value: string): string {
  return value.replace(/([_*`\[])/g, "\\$1");
}

export async function sendLoginAlert(params: {
  ip: string;
  userAgent: string;
  success: boolean;
  reason?: string;
}): Promise<void> {
  const settings = await getAllSettings();
  const siteName = settings.siteName || config.appName;
  const time = new Date().toLocaleString("id-ID", { timeZone: "Asia/Jakarta" });

  const icon = params.success ? "✅" : "⚠️";
  const status = params.success ? "Login berhasil" : "Login gagal";

  const lines = [
    `${icon} *${escapeMd(siteName)} - ${status}*`,
    "",
    `🕒 Waktu: ${time} WIB`,
    `🌐 IP: \`${escapeMd(params.ip)}\``,
    `💻 Device: ${escapeMd(params.userAgent || "Unknown")}`,
  ];

  if (!params.success && params.reason) {
    lines.push(`❗ Alasan: ${escapeMd(params.reason)}`);
  }

  await sendTelegramMessage(lines.join("\n"));
}

export async function sendUploadAlert(params: {
  fileName: string;
  size: string;
  mimeType: string;
  ip: string;
  slug: string;
  url: string;
}): Promise<void> {
  const settings = await getAllSettings();
  const siteName = settings.siteName || config.appName;
  const time = new Date().toLocaleString("id-ID", { timeZone: "Asia/Jakarta" });

  const lines = [
    `📤 *${escapeMd(siteName)} - File Baru Diupload*`,
    "",
    `📄 Nama: ${escapeMd(params.fileName)}`,
    `📦 Ukuran: ${escapeMd(params.size)}`,
    `🗂 Tipe: ${escapeMd(params.mimeType)}`,
    `🌐 IP Uploader: \`${escapeMd(params.ip)}\``,
    `🕒 Waktu: ${time} WIB`,
    `🔗 Link: ${params.url}`,
  ];

  await sendTelegramMessage(lines.join("\n"));
}
