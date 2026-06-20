import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { config } from "@/lib/config";

export async function GET(
  request: NextRequest,
  { params }: { params: { token: string } }
) {
  try {
    const file = await prisma.file.findUnique({
      where: { statsToken: params.token },
    });

    if (!file || file.deletedAt) {
      return NextResponse.json(
        { error: "Link statistik tidak ditemukan." },
        { status: 404 }
      );
    }

    const isExpired =
      !file.isPermanent && file.expiresAt ? file.expiresAt < new Date() : false;

    return NextResponse.json({
      slug: file.slug,
      originalName: file.originalName,
      mimeType: file.mimeType,
      extension: file.extension,
      size: Number(file.size),
      isPermanent: file.isPermanent,
      expiresAt: file.expiresAt?.toISOString() || null,
      isExpired,
      views: file.views,
      downloads: file.downloads,
      createdAt: file.createdAt.toISOString(),
      url: `${config.appUrl}/f/${file.slug}`,
      fullPreviewUrl: `${config.appUrl}/f/${file.slug}/p`,
    });
  } catch (error) {
    console.error("File stats error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan server." },
      { status: 500 }
    );
  }
}
