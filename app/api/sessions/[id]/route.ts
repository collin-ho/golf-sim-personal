// Session Detail API - Fetch single session with all related data
// Refs: Blueprint §7.3 (Session Detail)

import { prisma } from "@/server/prisma";
import { NextResponse } from "next/server";

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const session = await prisma.session.findUnique({
      where: { id: params.id },
      include: {
        drill: true,
        shots: {
          orderBy: { shotNumber: "asc" },
        },
        targets: {
          orderBy: { startShot: "asc" },
        },
        scores: true,
      },
    });

    if (!session) {
      return NextResponse.json(
        { error: "Session not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(session);
  } catch (error) {
    console.error("Failed to fetch session:", error);
    return NextResponse.json(
      { error: "Failed to fetch session" },
      { status: 500 }
    );
  }
}
