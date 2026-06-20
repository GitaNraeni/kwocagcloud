import { NextRequest, NextResponse } from "next/server";
import { config } from "@/lib/config";
import { sendTelegramOtp } from "@/lib/telegram-otp";
import { sendLoginAlert } from "@/lib/telegram-notify";
import { getClientIp } from "@/lib/utils";
import { randomUUID } from "crypto";

/**
 * Step 1: Verify username + password, then send OTP via Telegram
 */
export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const userAgent = request.headers.get("user-agent") || "Unknown";

  try {
    const { username, password } = await request.json();

    // Validate username & password
    if (username !== config.adminUsername || password !== config.adminPassword) {
      // Fire-and-forget alert, don't block the response on it
      sendLoginAlert({
        ip,
        userAgent,
        success: false,
        reason: "Username/password salah",
      }).catch(() => {});

      return NextResponse.json(
        { error: "Username atau password salah." },
        { status: 401 }
      );
    }

    // Generate session ID for OTP tracking
    const sessionId = randomUUID();

    // Send OTP via Telegram
    const sent = await sendTelegramOtp(sessionId, { ip, userAgent });

    if (!sent) {
      return NextResponse.json(
        { error: "Gagal mengirim kode OTP. Periksa konfigurasi Telegram." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      sessionId,
      message: "Kode OTP telah dikirim ke Telegram.",
    });
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan." },
      { status: 500 }
    );
  }
}
