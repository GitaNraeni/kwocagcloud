import { prisma } from "./prisma";
import { storage } from "./storage";
import { cleanupExpiredOtps } from "./telegram-otp";

/**
 * Cleanup expired files - permanently removes them from disk AND the
 * database (previously this only set deletedAt, leaving dead rows/files
 * behind forever). Also opportunistically clears out stale OTP rows.
 *
 * Run this as a cron job: npx ts-node src/lib/cron-cleanup.ts
 * Or call via API route: /api/cron/cleanup, or the admin dashboard "Cleanup" button.
 */
export async function cleanupExpiredFiles(): Promise<{
  deleted: number;
  errors: string[];
}> {
  const now = new Date();
  const errors: string[] = [];

  // Find expired files (and any leftover soft-deleted rows from before
  // this change, just in case)
  const expiredFiles = await prisma.file.findMany({
    where: {
      OR: [
        {
          isPermanent: false,
          expiresAt: { lte: now },
        },
        { deletedAt: { not: null } },
      ],
    },
  });

  let deleted = 0;

  for (const file of expiredFiles) {
    try {
      // Delete from storage
      await storage.delete(file.storagePath);

      // Hard delete from database
      await prisma.file.delete({ where: { id: file.id } });

      deleted++;
    } catch (error) {
      errors.push(`Failed to delete file ${file.id}: ${error}`);
    }
  }

  // Keep the OTP table tidy too
  await cleanupExpiredOtps().catch(() => {});

  return { deleted, errors };
}

// Run directly if called as script
if (require.main === module) {
  cleanupExpiredFiles()
    .then((result) => {
      console.log(`Cleanup complete. Deleted: ${result.deleted}`);
      if (result.errors.length > 0) {
        console.error("Errors:", result.errors);
      }
      process.exit(0);
    })
    .catch((error) => {
      console.error("Cleanup failed:", error);
      process.exit(1);
    });
}
