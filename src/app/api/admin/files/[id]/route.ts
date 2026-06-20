import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { storage } from "@/lib/storage";
import { verifyAdmin } from "@/lib/admin-auth";

// Permanently delete a file - removes the row from the DB AND the file
// from disk. This used to only soft-delete (set deletedAt), which left
// dead rows/files behind; the admin asked for delete to "really delete".
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const authError = verifyAdmin(request);
  if (authError) return authError;

  try {
    const file = await prisma.file.findUnique({
      where: { id: params.id },
    });

    if (!file) {
      return NextResponse.json(
        { error: "File tidak ditemukan." },
        { status: 404 }
      );
    }

    // Delete from storage first (best-effort, file row gets removed either way)
    await storage.delete(file.storagePath);

    // Hard delete from database
    await prisma.file.delete({ where: { id: params.id } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Delete file error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan." },
      { status: 500 }
    );
  }
}

// Update file (e.g., change expiration)
export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const authError = verifyAdmin(request);
  if (authError) return authError;

  try {
    const body = await request.json();
    const { expiration } = body;

    const updateData: any = {};

    if (expiration === "permanent") {
      updateData.isPermanent = true;
      updateData.expiresAt = null;
    } else if (expiration) {
      const days: Record<string, number> = {
        "30d": 30,
        "90d": 90,
        "1y": 365,
      };
      const d = days[expiration];
      if (d) {
        updateData.isPermanent = false;
        updateData.expiresAt = new Date(Date.now() + d * 24 * 60 * 60 * 1000);
      }
    }

    const file = await prisma.file.update({
      where: { id: params.id },
      data: updateData,
    });

    return NextResponse.json({
      id: file.id,
      expiresAt: file.expiresAt?.toISOString() || null,
      isPermanent: file.isPermanent,
    });
  } catch (error) {
    console.error("Update file error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan." },
      { status: 500 }
    );
  }
}
