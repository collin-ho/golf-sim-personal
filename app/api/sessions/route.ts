// Sessions API - List all sessions
// Refs: Blueprint §7 (Feature Specs)

import { prisma } from "@/server/prisma";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    const sessions = await prisma.session.findMany({
      orderBy: { date: "desc" },
      include: {
        drill: true,
        scores: true,
        _count: {
          select: { shots: true },
        },
      },
    });

    return NextResponse.json(sessions);
  } catch (error) {
    console.error("Failed to fetch sessions:", error);
    return NextResponse.json(
      { error: "Failed to fetch sessions" },
      { status: 500 }
    );
  }
}
