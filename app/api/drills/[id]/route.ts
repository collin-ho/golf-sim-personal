// Drill Detail API - Get single drill by ID
// Refs: Blueprint §2, Appendix A

import { prisma } from "@/server/prisma";
import { NextResponse } from "next/server";

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    // Try to find by drillCode first (DRILL-001, DRILL-002, etc.)
    // Fall back to database id (CUID)
    const drill = await prisma.drill.findFirst({
      where: {
        OR: [
          { drillCode: params.id },
          { id: params.id },
        ],
      },
    });

    if (!drill) {
      return NextResponse.json(
        { error: "Drill not found" },
        { status: 404 }
      );
    }

    // Parse rulesJson to expose drill properties
    const parsed = {
      ...drill,
      ...((drill.rulesJson as any) || {}),
    };

    return NextResponse.json(parsed);
  } catch (error) {
    console.error("Failed to fetch drill:", error);
    return NextResponse.json(
      { error: "Failed to fetch drill" },
      { status: 500 }
    );
  }
}
