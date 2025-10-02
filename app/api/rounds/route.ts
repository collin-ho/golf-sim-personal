// Rounds API - List all rounds
// Refs: Blueprint §13 M3, Appendix E

import { prisma } from "@/server/prisma";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    const rounds = await prisma.round.findMany({
      orderBy: { date: "desc" },
      include: {
        holes: {
          orderBy: { hole: "asc" },
        },
        _count: {
          select: { shots: true },
        },
      },
    });

    // Calculate summary stats for each round
    const roundsWithStats = rounds.map((round) => {
      const totalPar = round.holes.reduce((sum, hole) => sum + (hole.par || 0), 0);
      const totalScore = round.holes.reduce((sum, hole) => sum + (hole.score || 0), 0);
      const holesPlayed = round.holes.filter((h) => h.score !== null).length;

      return {
        ...round,
        stats: {
          totalPar,
          totalScore: totalScore || null,
          holesPlayed,
          scoreRelativeToPar: totalScore ? totalScore - totalPar : null,
        },
      };
    });

    return NextResponse.json(roundsWithStats);
  } catch (error) {
    console.error("Failed to fetch rounds:", error);
    return NextResponse.json(
      { error: "Failed to fetch rounds" },
      { status: 500 }
    );
  }
}

