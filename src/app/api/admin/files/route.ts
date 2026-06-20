import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyAdmin } from "@/lib/admin-auth";

export async function GET(request: NextRequest) {
  const authError = verifyAdmin(request);
  if (authError) return authError;

  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search") || "";
    const type = searchParams.get("type") || "";
    const status = searchParams.get("status") || "";
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "10", 10);

    const now = new Date();

    // Build where clause
    const where: any = { deletedAt: null };

    if (search) {
      where.originalName = { contains: search, mode: "insensitive" };
    }

    if (type) {
      where.mimeType = { startsWith: type };
    }

    if (status === "active") {
      where.OR = [
        { isPermanent: true },
        { expiresAt: { gt: now } },
      ];
    } else if (status === "expired") {
      where.isPermanent = false;
      where.expiresAt = { lte: now };
    }

    const [files, total] = await Promise.all([
      prisma.file.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.file.count({ where }),
    ]);

    type FileRow = Awaited<ReturnType<typeof prisma.file.findMany>>[number];

    return NextResponse.json({
      files: files.map((f: FileRow) => ({
        id: f.id,
        slug: f.slug,
        statsToken: f.statsToken,
        originalName: f.originalName,
        mimeType: f.mimeType,
        extension: f.extension,
        size: Number(f.size),
        uploadIp: f.uploadIp,
        expiresAt: f.expiresAt?.toISOString() || null,
        isPermanent: f.isPermanent,
        views: f.views,
        downloads: f.downloads,
        createdAt: f.createdAt.toISOString(),
        isExpired:
          !f.isPermanent && f.expiresAt ? f.expiresAt < now : false,
      })),
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error("Admin files error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan." },
      { status: 500 }
    );
  }
}
