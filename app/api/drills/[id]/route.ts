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

    // Parse rulesJson to expose drill properties, filtering out null values
    const rulesJson = (drill.rulesJson as any) || {};
    
    // Start with base drill properties, then add non-null rulesJson properties
    const parsed: any = {
      id: drill.drillCode || drill.id,
      name: drill.name,
      description: drill.description,
      status: drill.status,
      version: drill.version,
    };
    
    // Add non-null properties from rulesJson
    for (const [key, value] of Object.entries(rulesJson)) {
      if (value !== null && value !== undefined && !['id', 'name', 'description', 'status', 'version'].includes(key)) {
        parsed[key] = value;
      }
    }

    return NextResponse.json(parsed);
  } catch (error) {
    console.error("Failed to fetch drill:", error);
    return NextResponse.json(
      { error: "Failed to fetch drill" },
      { status: 500 }
    );
  }
}
