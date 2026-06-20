import { config } from "./config";
import { getFileExtension } from "./utils";

export interface ValidationResult {
  valid: boolean;
  error?: string;
}

// Default: only image and video
const DEFAULT_ALLOWED = ["jpg", "jpeg", "png", "gif", "webp", "mp4", "webm", "mov"];

export function validateFile(
  filename: string,
  size: number,
  mimeType: string,
  allowedExtensions?: string[],
  maxFileSizeMB: number = config.maxFileSizeMB
): ValidationResult {
  // Check file size (uses the live setting from the dashboard, not just env)
  const maxSizeBytes = maxFileSizeMB * 1024 * 1024;
  if (size > maxSizeBytes) {
    return {
      valid: false,
      error: `Ukuran file melebihi batas maksimal ${maxFileSizeMB}MB.`,
    };
  }

  // Check extension
  const ext = getFileExtension(filename);

  if (!ext) {
    return {
      valid: false,
      error: "File harus memiliki ekstensi.",
    };
  }

  // Check blocked extensions
  if (config.blockedExtensions.includes(ext)) {
    return {
      valid: false,
      error: `Tipe file .${ext} tidak diizinkan.`,
    };
  }

  // Check allowed extensions (use provided list or default)
  const allowed = allowedExtensions || DEFAULT_ALLOWED;
  if (!allowed.includes(ext)) {
    return {
      valid: false,
      error: `Tipe file .${ext} tidak didukung. Hanya gambar dan video yang diizinkan.`,
    };
  }

  // MIME type must be image or video
  if (!mimeType.startsWith("image/") && !mimeType.startsWith("video/")) {
    return {
      valid: false,
      error: "Hanya file gambar dan video yang diizinkan.",
    };
  }

  return { valid: true };
}
