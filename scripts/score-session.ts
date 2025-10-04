#!/usr/bin/env tsx

/**
 * Score Session CLI
 * 
 * Scores a session using the scoring engine and saves results to database
 * Refs: Blueprint §2, Appendix D, ADR-003
 * 
 * Usage:
 *   pnpm score:session --session-id <id> --drill-id <id>
 *   
 * Example:
 *   pnpm score:session --session-id cmg6lryx700026x7acl3fin2g --drill-id DRILL-001
 */

import { prisma } from '@/server/prisma';
import { scoreSession } from '@/lib/scoring/scoring-engine';
import { zDrillRules } from '@/schemas/zod/drill';
import fs from 'node:fs';
import path from 'node:path';

// ============================================================================
// CLI ARGS
// ============================================================================

const args = process.argv.slice(2);
const sessionIdIndex = args.indexOf('--session-id');
const drillIdIndex = args.indexOf('--drill-id');

if (sessionIdIndex === -1 || drillIdIndex === -1) {
  console.error('❌ Error: Both --session-id and --drill-id are required');
  console.log('\nUsage:');
  console.log('  pnpm score:session --session-id <id> --drill-id <id>');
  console.log('\nExample:');
  console.log('  pnpm score:session --session-id cmg6lryx700026x7acl3fin2g --drill-id DRILL-001');
  process.exit(1);
}

const sessionId = args[sessionIdIndex + 1];
const drillId = args[drillIdIndex + 1];

if (!sessionId || !drillId) {
  console.error('❌ Error: Session ID and Drill ID cannot be empty');
  process.exit(1);
}

// ============================================================================
// MAIN SCORING LOGIC
// ============================================================================

async function scoringMain() {
  console.log('🎯 FSX Scoring Engine\n');
  console.log(`📊 Session: ${sessionId}`);
  console.log(`🏌️  Drill: ${drillId}\n`);

  // Fetch session with shots
  const session = await prisma.session.findUnique({
    where: { id: sessionId },
    include: {
      shots: {
        orderBy: { shotNumber: 'asc' },
      },
      targets: {
        orderBy: { startShot: 'asc' },
      },
    },
  });

  if (!session) {
    console.error(`❌ Error: Session ${sessionId} not found`);
    process.exit(1);
  }

  console.log(`✅ Found session with ${session.shots.length} shots`);

  // Load drill rules
  const drillPath = path.join(process.cwd(), 'drills', `${drillId}.json`);
  
  if (!fs.existsSync(drillPath)) {
    console.error(`❌ Error: Drill file not found: ${drillPath}`);
    process.exit(1);
  }

  const drillJson = JSON.parse(fs.readFileSync(drillPath, 'utf-8'));
  const drillRules = zDrillRules.parse(drillJson);

  console.log(`✅ Loaded drill: ${drillRules.name}`);
  console.log(`   Distances: ${drillRules.distances_yd?.join(', ') || 'flexible'} yards`);
  console.log(`   Quality gates: ${Object.keys(drillRules.quality_gates || {}).join(', ') || 'none'}\n`);

  // Get drill database record for foreign key
  const drillRecord = await prisma.drill.findUnique({
    where: { drillCode: drillId },
  });

  if (!drillRecord) {
    console.error(`❌ Error: Drill ${drillId} not found in database`);
    console.log('   Run: pnpm load:drills');
    process.exit(1);
  }

  // Check for targets
  if (session.targets.length === 0) {
    console.log('⚠️  No targets defined for this session!');
    console.log('   Creating targets from drill definition and club mapping...\n');

    // FIXED CLUB-TO-TARGET MAPPING per drill definition
    // This drill has FIXED targets - we're testing CONTROL at specific distances
    // NOT finding "nearest target" - that would reward bad shots!
    const clubToTargetMap: Record<string, number> = {
      'LW': 80,   // LW MUST hit 80 yd target
      'SW': 100,  // SW MUST hit 100 yd target  
      'GW': 115,  // GW MUST hit 115 yd target
    };

    // Group shots by club type from CSV data
    const clubGroups = new Map<string, typeof session.shots>();
    
    for (const shot of session.shots) {
      const club = shot.club || 'Unknown';
      if (!clubGroups.has(club)) {
        clubGroups.set(club, []);
      }
      clubGroups.get(club)!.push(shot);
    }

    console.log(`   Found ${clubGroups.size} club types in session:`);
    for (const [club, shots] of clubGroups.entries()) {
      const avgCarry = shots.reduce((sum, s) => sum + s.carryYd, 0) / shots.length;
      const targetYd = clubToTargetMap[club];
      console.log(`   - ${club}: ${shots.length} shots, avg carry ${avgCarry.toFixed(1)} yd → target ${targetYd || 'UNMAPPED'} yd`);
    }

    // Create session_targets based on club groupings
    const targetAssignments: Array<{
      club: string;
      shots: typeof session.shots;
      targetYd: number;
    }> = [];

    for (const [club, shots] of clubGroups.entries()) {
      const targetYd = clubToTargetMap[club];
      
      if (!targetYd) {
        console.warn(`   ⚠️  Warning: Club ${club} not in drill definition, skipping`);
        continue;
      }

      targetAssignments.push({
        club,
        shots,
        targetYd,
      });
    }

    // Sort by target distance (ascending) for logical ordering
    targetAssignments.sort((a, b) => a.targetYd - b.targetYd);

    // Create session_targets based on actual shot numbers for each club
    console.log('\n   Creating targets (measures CONTROL - deviation from intended target):');
    for (const assignment of targetAssignments) {
      const shotNumbers = assignment.shots.map(s => s.shotNumber).sort((a, b) => a - b);
      const startShot = Math.min(...shotNumbers);
      const endShot = Math.max(...shotNumbers);

      await prisma.sessionTarget.create({
        data: {
          sessionId: session.id,
          startShot,
          endShot,
          targetYd: assignment.targetYd,
          aimLineDeg: drillRules.aim_line_deg || 0,
        },
      });
      
      console.log(`   ✅ ${assignment.club}: shots ${startShot}-${endShot} → ${assignment.targetYd} yd target (FIXED)`);
    }

    // Reload session with new targets
    const updatedSession = await prisma.session.findUnique({
      where: { id: sessionId },
      include: {
        shots: { orderBy: { shotNumber: 'asc' } },
        targets: { orderBy: { startShot: 'asc' } },
      },
    });
    
    if (updatedSession) {
      session.targets = updatedSession.targets;
    }
    
    console.log();
  } else {
    console.log(`✅ Found ${session.targets.length} target segments\n`);
  }

  // Map shots to scoring engine format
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
  console.log('🔄 Running scoring engine...\n');
  const result = scoreSession(sessionId, shotInputs, targetInputs, drillRules);

  // Display results
  console.log('📈 Scoring Results:');
  console.log(`   Total Points: ${result.summary.total_points.toFixed(1)}`);
  console.log(`   Max Possible: ${result.summary.max_possible.toFixed(1)}`);
  console.log(`   Normalized Score: ${result.summary.normalized_score}/100 🎯\n`);

  console.log('📊 Session Metrics:');
  console.log(`   Bias: ${result.summary.bias.depth_mean > 0 ? '+' : ''}${result.summary.bias.depth_mean} yd depth, ${result.summary.bias.lateral_mean > 0 ? '+' : ''}${result.summary.bias.lateral_mean} yd lateral`);
  console.log(`   Precision: ${result.summary.precision.radial_std} yd (radial std dev)`);
  console.log(`   Outliers: ${result.summary.outlier_count} shots flagged\n`);

  // Show per-shot breakdown (first 5 and any with outliers)
  console.log('🏌️  Shot Breakdown (sample):');
  
  const shotsToShow = [
    ...result.per_shot_scores.slice(0, 3),
    ...result.per_shot_scores.filter(s => s.outlier_flags.length > 0).slice(0, 2),
  ];

  for (const shot of shotsToShow) {
    const flags = shot.outlier_flags.length > 0 
      ? ` ⚠️  ${shot.outlier_flags.map(f => f.flag_reason).join('; ')}`
      : '';
    const bonuses = shot.total_bonus > 0
      ? ` +${(shot.total_bonus * 100).toFixed(0)}% bonus`
      : '';
    
    console.log(`   Shot ${shot.shot_number}: ${shot.ring_points} pts${bonuses} = ${shot.final_score.toFixed(1)} (${shot.proximity.radial_err.toFixed(1)} yd miss)${flags}`);
  }
  
  console.log();

  // Save to database
  console.log('💾 Saving score to database...');
  
  const breakdownData = {
    per_shot: result.per_shot_scores,
    summary: result.summary,
  };
  
  const scoreRecord = await prisma.score.upsert({
    where: {
      sessionId_drillId: {
        sessionId: session.id,
        drillId: drillRecord.id,
      },
    },
    update: {
      totalPoints: result.summary.total_points,
      normalizedScore: result.summary.normalized_score,
      breakdownJson: breakdownData as any, // Prisma JsonValue type
    },
    create: {
      sessionId: session.id,
      drillId: drillRecord.id,
      totalPoints: result.summary.total_points,
      normalizedScore: result.summary.normalized_score,
      breakdownJson: breakdownData as any, // Prisma JsonValue type
    },
  });

  console.log(`✅ Score saved: ${scoreRecord.id}\n`);
  console.log(`🎯 Final Score: ${result.summary.normalized_score}/100`);

  await prisma.$disconnect();
}

// Run the scoring
scoringMain().catch((error) => {
  console.error('\n❌ Scoring failed:', error);
  process.exit(1);
});
