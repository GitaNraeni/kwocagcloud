import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { customAlphabet } from "nanoid";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Generate a random slug that's hard to guess
const nanoid = customAlphabet(
  "abcdefghijklmnopqrstuvwxyz0123456789",
  12
);

export function generateSlug(): string {
  return nanoid();
}

// Stats token is longer than the public slug since it acts as a secret
// "management key" for the uploader to check their own stats.
const nanoidStatsToken = customAlphabet(
  "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789",
  24
);

export function generateStatsToken(): string {
  return nanoidStatsToken();
}

export function formatFileSize(bytes: number | bigint): string {
  const size = Number(bytes);
  if (size === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(size) / Math.log(k));
  return parseFloat((size / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
}

export function sanitizeFilename(filename: string): string {
  // Remove path separators and dangerous characters
  return filename
    .replace(/[/\\:*?"<>|]/g, "_")
    .replace(/\.\./g, "_")
    .trim();
}

export function getFileExtension(filename: string): string {
  const parts = filename.split(".");
  return parts.length > 1 ? parts.pop()!.toLowerCase() : "";
}

export function getFileCategory(mimeType: string): "image" | "video" | "audio" | "document" {
  if (mimeType.startsWith("image/")) return "image";
  if (mimeType.startsWith("video/")) return "video";
  if (mimeType.startsWith("audio/")) return "audio";
  return "document";
}

export function getClientIp(request: Request): string {
  const headers = request.headers;
  return (
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    headers.get("x-real-ip") ||
    "unknown"
  );
}

export function formatRemaining(
  expiresAt: Date | string | null,
  isPermanent: boolean
): string {
  if (isPermanent) return "Permanent";
  if (!expiresAt) return "-";

  const expiry = new Date(expiresAt);
  const diffMs = expiry.getTime() - Date.now();

  if (diffMs <= 0) return "Kadaluarsa";

  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (days >= 1) return `${days} hari lagi`;

  const hours = Math.floor(diffMs / (1000 * 60 * 60));
  if (hours >= 1) return `${hours} jam lagi`;

  const minutes = Math.max(1, Math.floor(diffMs / (1000 * 60)));
  return `${minutes} menit lagi`;
}

export function formatDate(date: Date | string): string {
  return new Date(date).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
