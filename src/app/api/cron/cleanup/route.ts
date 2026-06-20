import { NextRequest, NextResponse } from "next/server";
import { cleanupExpiredFiles } from "@/lib/cron-cleanup";

// This can be called by an external cron service
// Add your own auth mechanism for production
export async function GET(request: NextRequest) {
  // Simple auth via query param or header
  const authHeader = request.headers.get("authorization");
  const expectedToken = process.env.CRON_SECRET || process.env.ADMIN_PASSWORD;

  if (authHeader !== `Bearer ${expectedToken}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await cleanupExpiredFiles();
    return NextResponse.json(result);
  } catch (error) {
    console.error("Cron cleanup error:", error);
    return NextResponse.json(
      { error: "Cleanup failed" },
      { status: 500 }
    );
  }
}
