import { NextRequest, NextResponse } from "next/server";
import { config } from "@/lib/config";
import { verifyOtp } from "@/lib/telegram-otp";
import { sendLoginAlert } from "@/lib/telegram-notify";
import { getClientIp } from "@/lib/utils";

/**
 * Step 2: Verify OTP code and issue auth token
 */
export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const userAgent = request.headers.get("user-agent") || "Unknown";

  try {
    const { sessionId, otp } = await request.json();

    if (!sessionId || !otp) {
      return NextResponse.json(
        { error: "Session ID dan kode OTP diperlukan." },
        { status: 400 }
      );
    }

    // Verify OTP (persisted in DB, so this works reliably across
    // restarts/hot-reloads/serverless instances)
    const valid = await verifyOtp(sessionId, otp);

    if (!valid) {
      sendLoginAlert({
        ip,
        userAgent,
        success: false,
        reason: "Kode OTP salah atau kadaluarsa",
      }).catch(() => {});

      return NextResponse.json(
        { error: "Kode OTP salah atau sudah kadaluarsa." },
        { status: 401 }
      );
    }

    // Issue auth token
    const token = Buffer.from(
      `${config.adminUsername}:${config.adminPassword}:${Date.now()}`
    ).toString("base64");

    // Notify admin of successful login via Telegram (separate alert chat)
    sendLoginAlert({ ip, userAgent, success: true }).catch(() => {});

    return NextResponse.json({
      token,
      message: "Login berhasil.",
    });
  } catch (error) {
    console.error("OTP verify error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan." },
      { status: 500 }
    );
  }
}
