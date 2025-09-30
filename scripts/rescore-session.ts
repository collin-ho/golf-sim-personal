#!/usr/bin/env tsx

/**
 * Rescore Session Script
 * 
 * Deletes old session_targets and re-runs scoring with updated logic
 * Useful when target assignment logic changes (e.g., v0.6.3 club-to-target mapping fix)
 * Refs: Blueprint §6, v0.6.3 changelog
 * 
 * Usage:
 *   pnpm rescore -- --session-id <session-id> --drill-id <drill-id>
 * 
 * Example:
 *   pnpm rescore -- --session-id cm2abc123 --drill-id DRILL-003
 */

import { prisma } from '@/server/prisma';
import { execSync } from 'child_process';

// ============================================================================
// CLI ARGS
// ============================================================================

const args = process.argv.slice(2);
const sessionIdIndex = args.indexOf('--session-id');
const drillIdIndex = args.indexOf('--drill-id');

if (sessionIdIndex === -1 || drillIdIndex === -1) {
  console.error('❌ Error: Both --session-id and --drill-id are required');
  console.log('\nUsage:');
  console.log('  pnpm rescore -- --session-id <session-id> --drill-id <drill-id>');
  console.log('\nExample:');
  console.log('  pnpm rescore -- --session-id cm2abc123 --drill-id DRILL-003');
  process.exit(1);
}

const sessionId = args[sessionIdIndex + 1];
const drillId = args[drillIdIndex + 1];

if (!sessionId || !drillId) {
  console.error('❌ Error: Session ID and Drill ID are required');
  process.exit(1);
}

// ============================================================================
// MAIN RESCORE LOGIC
// ============================================================================

async function rescoreSession() {
  console.log('🔄 FSX Session Rescorer\n');
  console.log(`📋 Session ID: ${sessionId}`);
  console.log(`🎯 Drill ID: ${drillId}\n`);

  // Verify session exists
  const session = await prisma.session.findUnique({
    where: { id: sessionId },
    include: {
      shots: true,
      targets: true,
      scores: true,
    },
  });

  if (!session) {
    console.error(`❌ Error: Session ${sessionId} not found`);
    process.exit(1);
  }

  console.log(`✅ Found session with ${session.shots.length} shots\n`);

  // Delete old targets
  if (session.targets.length > 0) {
    console.log(`🗑️  Deleting ${session.targets.length} old target(s)...`);
    const deleted = await prisma.sessionTarget.deleteMany({
      where: { sessionId },
    });
    console.log(`   ✅ Deleted ${deleted.count} target(s)\n`);
  } else {
    console.log('ℹ️  No existing targets to delete\n');
  }

  // Delete old scores (will be regenerated)
  if (session.scores.length > 0) {
    console.log(`🗑️  Deleting ${session.scores.length} old score(s)...`);
    const deleted = await prisma.score.deleteMany({
      where: { sessionId },
    });
    console.log(`   ✅ Deleted ${deleted.count} score(s)\n`);
  }

  await prisma.$disconnect();

  // Re-run scoring script (will create new targets with updated logic)
  console.log('📊 Re-running scoring with updated target detection logic...\n');
  console.log('─'.repeat(60));
  
  try {
    execSync(
      `npm run score:session -- --session-id ${sessionId} --drill-id ${drillId}`,
      { stdio: 'inherit' }
    );
  } catch (error) {
    console.error('\n❌ Error running scoring script');
    process.exit(1);
  }

  console.log('\n' + '─'.repeat(60));
  console.log('\n✅ Rescore complete! Refresh your browser to see updated results.\n');
}

// Run the rescore
rescoreSession().catch((error) => {
  console.error('❌ Fatal error:', error);
  process.exit(1);
});
