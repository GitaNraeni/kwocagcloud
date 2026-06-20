import { prisma } from "./prisma";
import { config } from "./config";

/**
 * Checks how many uploads an IP has made today (UTC) and whether it's
 * still within the allowed daily limit.
 *
 * `limit` should come from the live admin settings (maxUploadPerIpPerDay)
 * so that changing it in the dashboard takes effect immediately. Falls
 * back to the static env config if not provided.
 */
export async function checkRateLimit(
  ip: string,
  limit: number = config.maxUploadPerIpPerDay
): Promise<{
  allowed: boolean;
  remaining: number;
  limit: number;
  used: number;
}> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const uploadCount = await prisma.file.count({
    where: {
      uploadIp: ip,
      createdAt: {
        gte: today,
        lt: tomorrow,
      },
    },
  });

  const remaining = Math.max(0, limit - uploadCount);

  return {
    allowed: uploadCount < limit,
    remaining,
    limit,
    used: uploadCount,
  };
}
