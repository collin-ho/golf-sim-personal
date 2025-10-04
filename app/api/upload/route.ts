// Upload API - Process CSV upload and create session
// Refs: Blueprint §6, §7.2, v0.8.3 Auto-Scoring Integration

import { prisma } from "@/server/prisma";
import { NextResponse } from "next/server";
import crypto from "crypto";
import { scoreSession } from "@/lib/scoring/scoring-engine";
import { zDrillRules } from "@/schemas/zod/drill";

type UploadRequest = {
  drillId: string;
  fileName: string;
  shots: any[];
  targetMappings: {
    club: string;
    targetYd: number;
    shotNumbers: number[];
  }[];
  notes?: string;
};

/**
 * Create flexible clusters for DRILL-000
 * Groups shots by club and clusters distances automatically
 */
function createFlexibleClusters(shots: any[]): { club: string; targetYd: number; shotNumbers: number[]; }[] {
  // Group shots by club first
  const clubGroups = new Map<string, any[]>();
  shots.forEach(shot => {
    if (!clubGroups.has(shot.club)) {
      clubGroups.set(shot.club, []);
    }
    clubGroups.get(shot.club)!.push(shot);
  });

  const mappings: { club: string; targetYd: number; shotNumbers: number[]; }[] = [];

  // For each club, cluster distances and create targets
  clubGroups.forEach((clubShots, club) => {
    // Simple clustering: group shots within 5 yards of each other
    const sortedShots = clubShots.sort((a, b) => a.carry_yd - b.carry_yd);

    let currentCluster: any[] = [];
    let currentTarget = sortedShots[0]?.carry_yd;

    sortedShots.forEach(shot => {
      if (Math.abs(shot.carry_yd - currentTarget) <= 5) {
        // Within cluster
        currentCluster.push(shot);
      } else {
        // New cluster
        if (currentCluster.length > 0) {
          // Create target from median of cluster
          const distances = currentCluster.map(s => s.carry_yd).sort((a, b) => a - b);
          const medianTarget = distances[Math.floor(distances.length / 2)];

          mappings.push({
            club,
            targetYd: Math.round(medianTarget),
            shotNumbers: currentCluster.map(s => s.shot_number).sort((a, b) => a - b)
          });
        }
        currentCluster = [shot];
        currentTarget = shot.carry_yd;
      }
    });

    // Add final cluster
    if (currentCluster.length > 0) {
      const distances = currentCluster.map(s => s.carry_yd).sort((a, b) => a - b);
      const medianTarget = distances[Math.floor(distances.length / 2)];

      mappings.push({
        club,
        targetYd: Math.round(medianTarget),
        shotNumbers: currentCluster.map(s => s.shot_number).sort((a, b) => a - b)
      });
    }
  });

  // Sort mappings by target distance
  return mappings.sort((a, b) => a.targetYd - b.targetYd);
}

export async function POST(request: Request) {
  try {
    const body: UploadRequest = await request.json();
    let { drillId, fileName, shots, targetMappings, notes } = body;

    // Generate session hash for idempotency
    const hashInput = `${fileName}|${shots.length}|${shots.map(s => s.shot_number).join(',')}`;
    const sessionHash = crypto.createHash('sha256').update(hashInput).digest('hex');

    // Check for duplicate
    const existing = await prisma.session.findFirst({
      where: {
        envJson: {
          path: ['session_hash'],
          equals: sessionHash,
        },
      },
    });

    if (existing) {
      return NextResponse.json(
        { error: 'Session already exists', sessionId: existing.id },
        { status: 409 }
      );
    }

    // Fetch drill by drillCode or database id
    const drill = await prisma.drill.findFirst({
      where: {
        OR: [
          { drillCode: drillId },
          { id: drillId },
        ],
      },
    });

    if (!drill) {
      return NextResponse.json(
        { error: 'Drill not found' },
        { status: 404 }
      );
    }

    // Parse drill rules to get upload_criteria
    const drillRules = zDrillRules.parse(drill.rulesJson);
    const uploadCriteria = drillRules.upload_criteria;

    // Handle different mapping types
    // CRITICAL FIX: Reassign to the local variable, not body property
    if (uploadCriteria?.mapping_type === 'flexible_clusters') {
      // DRILL-000: Auto-create targets based on shot clusters
      const autoMappings = createFlexibleClusters(shots);
      targetMappings = autoMappings;
    } else if (uploadCriteria?.mapping_type === 'sequential_distances') {
      // For sequential mapping, ignore targetMappings from frontend and create sequential targets
      const distances = drillRules.distances_yd || [];
      const shotsPerDistance = drillRules.shots_per_distance || 0;
      const totalExpectedShots = distances.length * shotsPerDistance;

      if (shots.length !== totalExpectedShots) {
        return NextResponse.json(
          { error: `Sequential mapping expected ${totalExpectedShots} shots (${distances.length} distances × ${shotsPerDistance} shots each), got ${shots.length}` },
          { status: 400 }
        );
      }

      // Create sequential target mappings
      // For sequential drills, determine most common club or use "Mixed"
      const clubCounts = new Map<string, number>();
      shots.forEach(shot => {
        clubCounts.set(shot.club, (clubCounts.get(shot.club) || 0) + 1);
      });
      const mostCommonClub = Array.from(clubCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Mixed';
      
      const sequentialMappings = distances.map((distance, index) => ({
        club: mostCommonClub,
        targetYd: distance,
        shotNumbers: shots
          .slice(index * shotsPerDistance, (index + 1) * shotsPerDistance)
          .map(s => s.shot_number)
      }));

      // Replace targetMappings with sequential ones
      targetMappings = sequentialMappings; // Fix: assign to local variable
    }

    // Get or create default user (temporary until auth is added)
    const defaultUser = await prisma.user.upsert({
      where: { email: 'demo@fsx-practice.local' },
      update: {},
      create: {
        email: 'demo@fsx-practice.local',
      },
    });

    // Create session with shots and targets in a transaction
    const session = await prisma.$transaction(async (tx) => {
      // Create session (use drill's database id, not drillCode)
      const newSession = await tx.session.create({
        data: {
          userId: defaultUser.id,
          drillId: drill.id, // Use the database CUID, not drillCode
          date: new Date(),
          notes: notes ?? null,
          envJson: {
            session_hash: sessionHash,
            source_file: fileName,
            unavailable_fields: [], // TODO: detect from shots
            original_shot_numbers: shots.map(s => s.shot_number), // Preserve original order
          },
        },
      });

      // CRITICAL: Renumber shots sequentially by club group
      // Session detail page expects: LW (1-10), SW (11-20), GW (21-30)
      // Refs: Blueprint v0.6.3 - club-to-target mapping
      
      // Sort target mappings by target distance (ensures LW → SW → GW order)
      const sortedMappings = [...targetMappings].sort((a, b) => a.targetYd - b.targetYd);
      
      let globalShotNumber = 1;
      const renumberedShots: any[] = [];
      const sessionTargets: any[] = [];

      for (const mapping of sortedMappings) {
        if (mapping.shotNumbers.length === 0) continue;
        
        const startShot = globalShotNumber;
        
        // Get shots for this club and renumber them
        const clubShots = shots.filter(s => 
          mapping.shotNumbers.includes(s.shot_number)
        );
        
        for (const shot of clubShots) {
          renumberedShots.push({
            sessionId: newSession.id,
            dedupeKey: `${newSession.id}:${globalShotNumber}`,
            shotNumber: globalShotNumber,
            club: shot.club,
            clubType: shot.club_type ?? null,
            ts: shot.ts ? new Date(shot.ts) : new Date(),
            carryYd: shot.carry_yd,
            totalYd: shot.total_yd ?? null,
            offlineYd: shot.offline_yd,
            ballSpeedMph: shot.ball_speed_mph ?? null,
            launchDeg: shot.launch_deg ?? null,
            totalSpinRpm: shot.total_spin_rpm ?? null,
            backSpinRpm: shot.back_spin_rpm ?? null,
            sideSpinRpm: shot.side_spin_rpm ?? null,
            peakHeightYd: shot.peak_height_yd ?? null,
            descentDeg: shot.descent_deg ?? null,
            clubSpeedMph: shot.club_speed_mph ?? null,
            clubSpeedImpactMph: shot.club_speed_impact_mph ?? null,
            smash: shot.smash ?? null,
            aoaDeg: shot.aoa_deg ?? null,
            clubPathDeg: shot.club_path_deg ?? null,
            faceToTargetDeg: shot.face_to_target_deg ?? null,
            pushPullDeg: shot.push_pull_deg ?? null,
            faceImpactHMm: shot.face_impact_h_mm ?? null,
            faceImpactVMm: shot.face_impact_v_mm ?? null,
          });
          globalShotNumber++;
        }
        
        const endShot = globalShotNumber - 1;
        
        // Create session target for this club group
        sessionTargets.push({
          sessionId: newSession.id,
          startShot,
          endShot,
          targetYd: mapping.targetYd,
          aimLineDeg: 0,
          widthYd: null,
        });
      }

      // Create all shots
      await tx.shot.createMany({
        data: renumberedShots,
      });

      // Create all session targets
      await tx.sessionTarget.createMany({
        data: sessionTargets,
      });

      return newSession;
    });

    // ========================================================================
    // AUTO-SCORING INTEGRATION (v0.8.3)
    // Score session immediately after creation (outside transaction)
    // Refs: Blueprint §4 Scoring Engine, §7.2 Auto-Scoring
    // ========================================================================
    
    try {
      console.log(`🎯 Auto-scoring session ${session.id}...`);
      const scoringStart = Date.now();

      // Parse drill rules from database
      const drillRules = zDrillRules.parse(drill.rulesJson);

      // Fetch created session with shots and targets for scoring
      const sessionWithData = await prisma.session.findUnique({
        where: { id: session.id },
        include: {
          shots: { orderBy: { shotNumber: 'asc' } },
          targets: { orderBy: { startShot: 'asc' } },
        },
      });

      if (!sessionWithData) {
        throw new Error('Session not found after creation');
      }

      // Map shots to scoring engine format
      const shotInputs = sessionWithData.shots.map(shot => ({
        shot_number: shot.shotNumber,
        club: shot.club,
        carry_yd: shot.carryYd,
        offline_yd: shot.offlineYd,
        total_spin_rpm: shot.totalSpinRpm,
        smash: shot.smash,
        launch_deg: shot.launchDeg,
        peak_height_yd: shot.peakHeightYd,
      }));

      // Map targets to scoring engine format
      const targetInputs = sessionWithData.targets.map(t => ({
        start_shot: t.startShot,
        end_shot: t.endShot,
        target_yd: t.targetYd,
      }));

      // Run scoring engine (synchronous, pure computation)
      const scoreResult = scoreSession(
        session.id,
        shotInputs,
        targetInputs,
        drillRules
      );

      // Save score to database
      const breakdownData = {
        per_shot: scoreResult.per_shot_scores,
        summary: scoreResult.summary,
      };

      await prisma.score.upsert({
        where: {
          sessionId_drillId: {
            sessionId: session.id,
            drillId: drill.id,
          },
        },
        update: {
          totalPoints: scoreResult.summary.total_points,
          normalizedScore: scoreResult.summary.normalized_score,
          breakdownJson: breakdownData as any, // Prisma JsonValue type
        },
        create: {
          sessionId: session.id,
          drillId: drill.id,
          totalPoints: scoreResult.summary.total_points,
          normalizedScore: scoreResult.summary.normalized_score,
          breakdownJson: breakdownData as any, // Prisma JsonValue type
        },
      });

      const scoringDuration = Date.now() - scoringStart;
      console.log(`✅ Scoring complete in ${scoringDuration}ms - Score: ${scoreResult.summary.normalized_score}/100`);

      return NextResponse.json({ 
        success: true, 
        sessionId: session.id,
        scored: true,
        normalizedScore: scoreResult.summary.normalized_score,
        totalPoints: scoreResult.summary.total_points,
        scoringDuration,
      });

    } catch (scoringError) {
      // Scoring failed, but session was created successfully
      // User can retry scoring manually via CLI
      console.error("⚠️  Auto-scoring failed (session saved):", scoringError);
      
      return NextResponse.json({ 
        success: true, 
        sessionId: session.id,
        scored: false,
        warning: 'Session created successfully, but auto-scoring failed. You can run manual scoring via CLI.',
        error: scoringError instanceof Error ? scoringError.message : 'Scoring failed',
      });
    }

  } catch (error) {
    // Session creation failed - full failure
    console.error("❌ Upload failed:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Upload failed" },
      { status: 500 }
    );
  }
}
