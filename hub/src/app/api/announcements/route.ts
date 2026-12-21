import { NextResponse } from "next/server";
import { defaultAnnouncementStore } from "@/lib/announcement-store";

export async function GET() {
  const feed = defaultAnnouncementStore.getPublicFeed();
  return NextResponse.json({ ok: true, ...feed });
}
