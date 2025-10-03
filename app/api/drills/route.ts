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

    // Parse rulesJson for each drill, filtering out null values
    const parsedDrills = drills.map(drill => {
      const rulesJson = (drill.rulesJson as any) || {};
      
      // Start with base drill properties, then add non-null rulesJson properties
      const result: any = {
        id: drill.drillCode || drill.id,
        name: drill.name,
        description: drill.description,
        status: drill.status,
        version: drill.version,
      };
      
      // Add non-null properties from rulesJson
      for (const [key, value] of Object.entries(rulesJson)) {
        if (value !== null && value !== undefined && !['id', 'name', 'description', 'status', 'version'].includes(key)) {
          result[key] = value;
        }
      }

      return result;
    });

    return NextResponse.json(parsedDrills);
  } catch (error) {
    console.error("Failed to fetch drills:", error);
    return NextResponse.json(
      { error: "Failed to fetch drills" },
      { status: 500 }
    );
  }
}
