import { NextResponse } from "next/server";
import { getPublicSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const settings = await getPublicSettings();
    return NextResponse.json(settings);
  } catch (error) {
    console.error("Public settings error:", error);
    return NextResponse.json(
      {
        siteName: "KWOCAG Cloud",
        allowedExtensions: "jpg,jpeg,png,gif,webp,mp4,webm,mov",
        maxFileSizeMB: 100,
        maxUploadPerIpPerDay: 20,
      },
      { status: 200 }
    );
  }
}
