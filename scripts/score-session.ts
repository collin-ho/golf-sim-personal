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
  console.log(`   Distances: ${drillRules.distances_yd.join(', ')} yards`);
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
    console.log('   Creating default targets from drill distances...\n');

    // Auto-create targets from drill definition
    const shots_per_distance = drillRules.shots_per_distance;
    const total_shots = session.shots.length;
    let shot_index = 1;
    let distance_index = 0;

    while (shot_index <= total_shots) {
      const distance = drillRules.distances_yd[distance_index % drillRules.distances_yd.length];
      const end_shot = Math.min(shot_index + shots_per_distance - 1, total_shots);

      await prisma.sessionTarget.create({
        data: {
          sessionId: session.id,
          startShot: shot_index,
          endShot: end_shot,
          targetYd: distance,
          aimLineDeg: drillRules.aim_line_deg || 0,
        },
      });
      console.log(`   ✅ Created target: shots ${shot_index}-${end_shot} → ${distance} yd`);
      
      shot_index = end_shot + 1;
      distance_index++;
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
      breakdownJson: {
        per_shot: result.per_shot_scores,
        summary: result.summary,
      },
    },
    create: {
      sessionId: session.id,
      drillId: drillRecord.id,
      totalPoints: result.summary.total_points,
      normalizedScore: result.summary.normalized_score,
      breakdownJson: {
        per_shot: result.per_shot_scores,
        summary: result.summary,
      },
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
