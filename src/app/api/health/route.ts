import { NextResponse } from "next/server";
import { ovraMetrics } from "@/lib/observability/metrics";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    service: "ovra",
    timestamp: new Date().toISOString(),
    metrics: ovraMetrics.snapshot(),
  });
}
