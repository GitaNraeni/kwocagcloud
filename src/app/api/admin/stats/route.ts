import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyAdmin } from "@/lib/admin-auth";

export async function GET(request: NextRequest) {
  const authError = verifyAdmin(request);
  if (authError) return authError;

  try {
    const now = new Date();

    const [totalFiles, activeFiles, expiredFiles, totalViews, totalDownloads] =
      await Promise.all([
        prisma.file.count({ where: { deletedAt: null } }),
        prisma.file.count({
          where: {
            deletedAt: null,
            OR: [
              { isPermanent: true },
              { expiresAt: { gt: now } },
            ],
          },
        }),
        prisma.file.count({
          where: {
            deletedAt: null,
            isPermanent: false,
            expiresAt: { lte: now },
          },
        }),
        prisma.file.aggregate({
          _sum: { views: true },
          where: { deletedAt: null },
        }),
        prisma.file.aggregate({
          _sum: { downloads: true },
          where: { deletedAt: null },
        }),
      ]);

    // Calculate total storage
    const storageResult = await prisma.file.aggregate({
      _sum: { size: true },
      where: { deletedAt: null },
    });

    return NextResponse.json({
      totalFiles,
      activeFiles,
      expiredFiles,
      totalViews: totalViews._sum.views || 0,
      totalDownloads: totalDownloads._sum.downloads || 0,
      totalStorage: Number(storageResult._sum.size || 0),
    });
  } catch (error) {
    console.error("Stats error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan." },
      { status: 500 }
    );
  }
}
