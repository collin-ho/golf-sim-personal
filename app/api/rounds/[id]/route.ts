// Round Detail API - Fetch single round with all data
// Refs: Blueprint §13 M3, Appendix E

import { prisma } from "@/server/prisma";
import { NextResponse } from "next/server";

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const round = await prisma.round.findUnique({
      where: { id: params.id },
      include: {
        holes: {
          orderBy: { hole: "asc" },
        },
        shots: {
          orderBy: [{ hole: "asc" }, { shotIndex: "asc" }],
        },
      },
    });

    if (!round) {
      return NextResponse.json(
        { error: "Round not found" },
        { status: 404 }
      );
    }

    // Calculate round statistics
    const totalPar = round.holes.reduce((sum, hole) => sum + (hole.par || 0), 0);
    const totalScore = round.holes.reduce((sum, hole) => sum + (hole.score || 0), 0);
    const fairwaysHit = round.holes.filter((h) => h.fir === true).length;
    const greensHit = round.holes.filter((h) => h.gir === true).length;
    const totalPutts = round.holes.reduce((sum, hole) => sum + (hole.putts || 0), 0);

    return NextResponse.json({
      ...round,
      stats: {
        totalPar,
        totalScore: totalScore || null,
        scoreRelativeToPar: totalScore ? totalScore - totalPar : null,
        fairwaysHit,
        fairwayPercentage: fairwaysHit > 0 ? (fairwaysHit / 14) * 100 : null, // Par 4s and 5s
        greensHit,
        girPercentage: greensHit > 0 ? (greensHit / 18) * 100 : null,
        totalPutts: totalPutts || null,
        puttsPerHole: totalPutts > 0 ? totalPutts / 18 : null,
      },
    });
  } catch (error) {
    console.error("Failed to fetch round:", error);
    return NextResponse.json(
      { error: "Failed to fetch round" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const roundId = params.id;

    // Check if round exists
    const round = await prisma.round.findUnique({
      where: { id: roundId },
      include: {
        _count: {
          select: { holes: true, shots: true },
        },
      },
    });

    if (!round) {
      return NextResponse.json(
        { error: "Round not found" },
        { status: 404 }
      );
    }

    // Delete round (cascades to holes and shots via Prisma schema)
    await prisma.round.delete({
      where: { id: roundId },
    });

    console.log(
      `🗑️  Deleted round ${roundId} at ${round.course} (${round._count.holes} holes, ${round._count.shots} shots)`
    );

    return NextResponse.json({
      success: true,
      message: "Round deleted successfully",
    });
  } catch (error) {
    console.error("Delete round failed:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Delete failed" },
      { status: 500 }
    );
  }
}

