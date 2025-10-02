// Drills API - List all drills
// Refs: Blueprint §2, §6, Appendix A

import { prisma } from "@/server/prisma";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    const drills = await prisma.drill.findMany({
      where: { status: "active" },
      orderBy: { name: "asc" },
    });

    // Parse rulesJson for each drill
    const parsedDrills = drills.map(drill => ({
      ...drill,
      ...((drill.rulesJson as any) || {}),
    }));

    return NextResponse.json(parsedDrills);
  } catch (error) {
    console.error("Failed to fetch drills:", error);
    return NextResponse.json(
      { error: "Failed to fetch drills" },
      { status: 500 }
    );
  }
}
