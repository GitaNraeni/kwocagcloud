import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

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
        { error: "File tidak ditemukan atau telah dihapus." },
        { status: 404 }
      );
    }

    // Check if expired
    if (!file.isPermanent && file.expiresAt && file.expiresAt < new Date()) {
      return NextResponse.json(
        { error: "File sudah kadaluarsa atau telah dihapus." },
        { status: 410 }
      );
    }

    // Increment view count
    await prisma.file.update({
      where: { id: file.id },
      data: { views: { increment: 1 } },
    });

    return NextResponse.json({
      slug: file.slug,
      originalName: file.originalName,
      mimeType: file.mimeType,
      extension: file.extension,
      size: Number(file.size),
      isPermanent: file.isPermanent,
      expiresAt: file.expiresAt?.toISOString() || null,
      views: file.views + 1,
      downloads: file.downloads,
      createdAt: file.createdAt.toISOString(),
    });
  } catch (error) {
    console.error("File info error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan server." },
      { status: 500 }
    );
  }
}
