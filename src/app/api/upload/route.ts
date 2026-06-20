import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { storage } from "@/lib/storage";
import { config, expirationOptions } from "@/lib/config";
import { checkRateLimit } from "@/lib/rate-limit";
import { validateFile } from "@/lib/validation";
import { getAllSettings } from "@/lib/settings";
import { sendUploadAlert } from "@/lib/telegram-notify";
import {
  generateSlug,
  generateStatsToken,
  sanitizeFilename,
  getFileExtension,
  getClientIp,
  formatFileSize,
} from "@/lib/utils";
import { customAlphabet } from "nanoid";

const nanoidFile = customAlphabet("abcdefghijklmnopqrstuvwxyz0123456789", 16);

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);

    // Get dynamic settings (admin dashboard can change these live)
    const settings = await getAllSettings();
    const maxUploads = parseInt(settings.maxUploadPerIpPerDay, 10) || config.maxUploadPerIpPerDay;
    const maxFileSizeMB = parseInt(settings.maxFileSizeMB, 10) || config.maxFileSizeMB;

    // Check rate limit using the LIVE per-IP daily limit from settings
    const rateLimit = await checkRateLimit(ip, maxUploads);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          error: `Limit upload harian tercapai (${rateLimit.used}/${rateLimit.limit}). Coba lagi besok.`,
        },
        { status: 429 }
      );
    }

    // Parse form data
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const expiration = formData.get("expiration") as string;

    if (!file) {
      return NextResponse.json(
        { error: "File tidak ditemukan." },
        { status: 400 }
      );
    }

    // Get allowed extensions from settings
    const allowedExtensions = settings.allowedExtensions
      .split(",")
      .map((e) => e.trim())
      .filter(Boolean);

    // Validate file against the LIVE settings (size + extensions)
    const validation = validateFile(
      file.name,
      file.size,
      file.type,
      allowedExtensions,
      maxFileSizeMB
    );
    if (!validation.valid) {
      return NextResponse.json(
        { error: validation.error },
        { status: 400 }
      );
    }

    // Calculate expiration
    const isPermanent = expiration === "permanent";
    let expiresAt: Date | null = null;

    if (!isPermanent) {
      const option = expirationOptions.find((o) => o.value === expiration);
      if (option && option.days) {
        expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + option.days);
      } else {
        expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + 30);
      }
    }

    // Generate safe filename
    const ext = getFileExtension(file.name);
    const storedName = `${nanoidFile()}.${ext}`;
    const slug = generateSlug();
    const statsToken = generateStatsToken();

    // Read file buffer
    const buffer = Buffer.from(await file.arrayBuffer());

    // Save to storage
    const storagePath = await storage.save(storedName, buffer);

    // Save to database
    const fileRecord = await prisma.file.create({
      data: {
        slug,
        statsToken,
        originalName: sanitizeFilename(file.name),
        storedName,
        mimeType: file.type || "application/octet-stream",
        extension: ext,
        size: BigInt(file.size),
        storagePath,
        uploadIp: ip,
        expiresAt,
        isPermanent,
      },
    });

    const appUrl = config.appUrl;
    const url = `${appUrl}/f/${fileRecord.slug}`;
    const statsUrl = `${appUrl}/s/${fileRecord.statsToken}`;

    // Notify admin via Telegram (fire-and-forget, doesn't block response)
    sendUploadAlert({
      fileName: fileRecord.originalName,
      size: formatFileSize(Number(fileRecord.size)),
      mimeType: fileRecord.mimeType,
      ip,
      slug: fileRecord.slug,
      url,
    }).catch(() => {});

    return NextResponse.json({
      slug: fileRecord.slug,
      statsToken: fileRecord.statsToken,
      originalName: fileRecord.originalName,
      size: Number(fileRecord.size),
      mimeType: fileRecord.mimeType,
      expiresAt: fileRecord.expiresAt?.toISOString() || null,
      isPermanent: fileRecord.isPermanent,
      url,
      statsUrl,
      fileUrl: `${appUrl}/api/file/${fileRecord.slug}`,
    });
  } catch (error: any) {
    console.error("Upload error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan server." },
      { status: 500 }
    );
  }
}
