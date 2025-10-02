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

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const sessionId = params.id;

    // Check if session exists
    const session = await prisma.session.findUnique({
      where: { id: sessionId },
      include: {
        _count: {
          select: { shots: true, scores: true, targets: true },
        },
      },
    });

    if (!session) {
      return NextResponse.json(
        { error: "Session not found" },
        { status: 404 }
      );
    }

    // Delete session (cascades to shots, scores, targets via Prisma schema)
    await prisma.session.delete({
      where: { id: sessionId },
    });

    console.log(
      `🗑️  Deleted session ${sessionId} (${session._count.shots} shots, ${session._count.scores} scores, ${session._count.targets} targets)`
    );

    return NextResponse.json({
      success: true,
      message: "Session deleted successfully",
    });
  } catch (error) {
    console.error("Delete session failed:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Delete failed" },
      { status: 500 }
    );
  }
}
