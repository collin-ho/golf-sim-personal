// Score Session API - Score an existing session
// Refs: Blueprint v0.8.3 Auto-Scoring

import { prisma } from "@/server/prisma";
import { NextResponse } from "next/server";
import { scoreSession } from "@/lib/scoring/scoring-engine";
import { zDrillRules } from "@/schemas/zod/drill";

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const sessionId = params.id;

    // Fetch session with all data
    const session = await prisma.session.findUnique({
      where: { id: sessionId },
      include: {
        drill: true,
        shots: { orderBy: { shotNumber: 'asc' } },
        targets: { orderBy: { startShot: 'asc' } },
      },
    });

    if (!session) {
      return NextResponse.json(
        { error: 'Session not found' },
        { status: 404 }
      );
    }

    if (!session.drill) {
      return NextResponse.json(
        { error: 'Session has no drill assigned' },
        { status: 400 }
      );
    }

    if (session.targets.length === 0) {
      return NextResponse.json(
        { error: 'Session has no targets defined' },
        { status: 400 }
      );
    }

    console.log(`🎯 Scoring session ${sessionId}...`);
    const scoringStart = Date.now();

    // Parse drill rules
    const drillRules = zDrillRules.parse(session.drill.rulesJson);

    // Map to scoring engine format
    const shotInputs = session.shots.map(shot => ({
      shot_number: shot.shotNumber,
      club: shot.club,
      carry_yd: shot.carryYd,
      offline_yd: shot.offlineYd,
      total_spin_rpm: shot.totalSpinRpm,
      smash: shot.smash,
      launch_deg: shot.launchDeg,
      peak_height_yd: shot.peakHeightYd,
    }));

    const targetInputs = session.targets.map(t => ({
      start_shot: t.startShot,
      end_shot: t.endShot,
      target_yd: t.targetYd,
    }));

    // Run scoring engine
    const scoreResult = scoreSession(
      sessionId,
      shotInputs,
      targetInputs,
      drillRules
    );

    // Save score
    const breakdownData = {
      per_shot: scoreResult.per_shot_scores,
      summary: scoreResult.summary,
    };

    await prisma.score.upsert({
      where: {
        sessionId_drillId: {
          sessionId: session.id,
          drillId: session.drill.id,
        },
      },
      update: {
        totalPoints: scoreResult.summary.total_points,
        normalizedScore: scoreResult.summary.normalized_score,
        breakdownJson: breakdownData as any,
      },
      create: {
        sessionId: session.id,
        drillId: session.drill.id,
        totalPoints: scoreResult.summary.total_points,
        normalizedScore: scoreResult.summary.normalized_score,
        breakdownJson: breakdownData as any,
      },
    });

    const scoringDuration = Date.now() - scoringStart;
    console.log(`✅ Scoring complete in ${scoringDuration}ms - Score: ${scoreResult.summary.normalized_score}/100`);

    return NextResponse.json({
      success: true,
      normalizedScore: scoreResult.summary.normalized_score,
      totalPoints: scoreResult.summary.total_points,
      scoringDuration,
    });

  } catch (error) {
    console.error('Scoring failed:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Scoring failed' },
      { status: 500 }
    );
  }
}
