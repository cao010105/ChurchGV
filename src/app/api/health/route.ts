import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    app: process.env.NEXT_PUBLIC_APP_NAME ?? "CHURCH EXAM SYSTEM",
    dbProvider: process.env.DB_PROVIDER ?? "sheets",
    timestamp: new Date().toISOString(),
  });
}

