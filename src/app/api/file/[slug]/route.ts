import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { storage } from "@/lib/storage";
import fs from "fs/promises";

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

    // Return file with proper headers
    const headers = new Headers();
    headers.set("Content-Type", file.mimeType);
    headers.set("Content-Length", file.size.toString());
    headers.set(
      "Content-Disposition",
      `inline; filename="${encodeURIComponent(file.originalName)}"`
    );
    headers.set("Cache-Control", "public, max-age=86400");

    return new NextResponse(fileBuffer, { headers });
  } catch (error) {
    console.error("File serve error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan server." },
      { status: 500 }
    );
  }
}
