import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { storage } from "@/lib/storage";
import fs from "fs/promises";

/**
 * Force download endpoint - always triggers browser download dialog
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { slug: string } }
) {
  try {
    const file = await prisma.file.findUnique({
      where: { slug: params.slug },
    });

    if (!file || file.deletedAt) {
      return NextResponse.json(
        { error: "File tidak ditemukan." },
        { status: 404 }
      );
    }

    // Check if expired
    if (!file.isPermanent && file.expiresAt && file.expiresAt < new Date()) {
      return NextResponse.json(
        { error: "File sudah kadaluarsa." },
        { status: 410 }
      );
    }

    // Increment download count
    await prisma.file.update({
      where: { id: file.id },
      data: { downloads: { increment: 1 } },
    });

    // Get file from storage
    const filePath = storage.getFilePath(file.storagePath);
    const fileBuffer = await fs.readFile(filePath);

    // Return file with ATTACHMENT disposition to force download
    const headers = new Headers();
    headers.set("Content-Type", "application/octet-stream");
    headers.set("Content-Length", file.size.toString());
    headers.set(
      "Content-Disposition",
      `attachment; filename="${encodeURIComponent(file.originalName)}"; filename*=UTF-8''${encodeURIComponent(file.originalName)}`
    );
    headers.set("Cache-Control", "no-cache");

    return new NextResponse(fileBuffer, { headers });
  } catch (error) {
    console.error("File download error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan server." },
      { status: 500 }
    );
  }
}
