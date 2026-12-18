import { NextResponse } from "next/server";
import { databaseProvider } from "@/lib/providers/database";

export async function GET() {
  const dbOk = await databaseProvider.healthCheck();
  const isProd = process.env.NODE_ENV === "production";

  if (isProd && !dbOk) {
    return NextResponse.json(
      { status: "not_ready", db: false, timestamp: new Date().toISOString() },
      { status: 503 }
    );
  }

  return NextResponse.json({
    status: "ready",
    db: dbOk,
    timestamp: new Date().toISOString(),
  });
}
