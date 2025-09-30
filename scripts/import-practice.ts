#!/usr/bin/env tsx

/**
 * Practice CSV Importer
 * 
 * Imports FSX Play practice session CSV exports into the database
 * Refs: Blueprint §6, Appendix C, Implementation Manual §4
 * 
 * Usage:
 *   pnpm import:practice --file path/to/practice.csv [--user-id <id>] [--drill-id <id>]
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { parse } from 'csv-parse/sync';
import { prisma } from '@/server/prisma';
import { mapPracticeRow, coerceTypes, detectUnavailableFields } from '@/lib/csv/column-mapper';
import { zPracticeShot } from '@/schemas/zod/practice';
import gc3Profile from '@/hardware_profiles/gc3.json';

// ============================================================================
// CLI ARGS
// ============================================================================

const args = process.argv.slice(2);
const fileIndex = args.indexOf('--file');
const userIdIndex = args.indexOf('--user-id');
const drillIdIndex = args.indexOf('--drill-id');

if (fileIndex === -1) {
  console.error('❌ Error: --file argument is required');
  console.log('\nUsage:');
  console.log('  pnpm import:practice --file <path-to-csv> [--user-id <id>] [--drill-id <id>]');
  console.log('\nExample:');
  console.log('  pnpm import:practice --file fixtures/practice/sw_gw_wedge_ladder.csv');
  process.exit(1);
}

const filePath = args[fileIndex + 1];
const userId = userIdIndex !== -1 ? args[userIdIndex + 1] : null;
const drillId = drillIdIndex !== -1 ? args[drillIdIndex + 1] : null;

if (!filePath) {
  console.error('❌ Error: File path is required after --file');
  process.exit(1);
}

// ============================================================================
// MAIN IMPORT LOGIC
// ============================================================================

async function importPracticeCSV() {
  console.log('🏌️  FSX Practice CSV Importer\n');
  console.log(`📁 File: ${filePath}`);

  // Validate file exists
  if (!fs.existsSync(filePath)) {
    console.error(`❌ Error: File not found: ${filePath}`);
    process.exit(1);
  }

  // Read and parse CSV
  const csvContent = fs.readFileSync(filePath, 'utf-8');
  const rawRows = parse(csvContent, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  });

  console.log(`📊 Parsed ${rawRows.length} rows\n`);

  if (rawRows.length === 0) {
    console.error('❌ Error: CSV file is empty');
    process.exit(1);
  }

  // Apply column mapping and type coercion
  const mappedRows = rawRows.map((row: any) => {
    const mapped = mapPracticeRow(row);
    return coerceTypes(mapped);
  });

  // Detect unavailable fields (GC3 always-zero fields)
  const unavailableFields = detectUnavailableFields(
    mappedRows,
    gc3Profile.always_zero_fields
  );

  console.log('🔍 Unavailable fields (always zero):', unavailableFields.length > 0 ? unavailableFields.join(', ') : 'none');

  // Generate session hash for idempotency
  const filename = path.basename(filePath);
  const sessionHash = crypto
    .createHash('sha256')
    .update(`${filename}|${mappedRows.length}|${mappedRows[0]?.ts || ''}`)
    .digest('hex')
    .substring(0, 16);

  console.log(`🔑 Session hash: ${sessionHash}`);

  // Get or create user (for MVP, create a default user if none specified)
  let actualUserId = userId;
  if (!actualUserId) {
    const defaultUser = await prisma.user.upsert({
      where: { email: 'default@fsx-practice.local' },
      update: {},
      create: {
        email: 'default@fsx-practice.local',
      },
    });
    actualUserId = defaultUser.id;
    console.log(`👤 Using default user: ${actualUserId}\n`);
  }

  // Check for existing session with same hash
  const existingSession = await prisma.session.findFirst({
    where: {
      userId: actualUserId,
      envJson: {
        path: ['session_hash'],
        equals: sessionHash,
      },
    },
  });

  if (existingSession) {
    console.log(`⚠️  Session already imported (hash: ${sessionHash})`);
    console.log(`   Session ID: ${existingSession.id}`);
    console.log(`   Use --force to reimport (not yet implemented)`);
    process.exit(0);
  }

  // Create session
  const session = await prisma.session.create({
    data: {
      userId: actualUserId,
      drillId: drillId,
      date: new Date(mappedRows[0]?.ts || Date.now()),
      envJson: {
        session_hash: sessionHash,
        unavailable_fields: unavailableFields,
        source_file: filename,
        hardware_profile: 'gc3',
      },
    },
  });

  console.log(`✅ Created session: ${session.id}\n`);

  // Validate and insert shots
  let inserted = 0;
  let skipped = 0;
  let errors = 0;

  for (const [index, row] of mappedRows.entries()) {
    try {
      // Validate with Zod
      const validatedShot = zPracticeShot.parse(row);

      // Generate dedupe key
      const dedupeKey = crypto
        .createHash('sha256')
        .update(
          `${session.id}|${validatedShot.shot_number}|${validatedShot.club}|${validatedShot.carry_yd}|${validatedShot.offline_yd}|${validatedShot.ts}`
        )
        .digest('hex');

      // Check if shot already exists
      const exists = await prisma.shot.findUnique({
        where: { dedupeKey },
      });

      if (exists) {
        skipped++;
        continue;
      }

      // Insert shot
      await prisma.shot.create({
        data: {
          sessionId: session.id,
          dedupeKey,
          shotNumber: validatedShot.shot_number,
          club: validatedShot.club,
          clubType: validatedShot.club_type || null,
          ts: new Date(validatedShot.ts),
          ballSpeedMph: validatedShot.ball_speed_mph || null,
          launchDeg: validatedShot.launch_deg || null,
          totalSpinRpm: validatedShot.total_spin_rpm || null,
          backSpinRpm: validatedShot.back_spin_rpm || null,
          sideSpinRpm: validatedShot.side_spin_rpm || null,
          carryYd: validatedShot.carry_yd,
          totalYd: validatedShot.total_yd || null,
          offlineYd: validatedShot.offline_yd,
          pushPullDeg: validatedShot.push_pull_deg || null,
          peakHeightYd: validatedShot.peak_height_yd || null,
          descentDeg: validatedShot.descent_deg || null,
          clubSpeedMph: validatedShot.club_speed_mph || null,
          clubSpeedImpactMph: validatedShot.club_speed_impact_mph || null,
          smash: validatedShot.smash || null,
          aoaDeg: validatedShot.aoa_deg || null,
          clubPathDeg: validatedShot.club_path_deg || null,
          faceToTargetDeg: validatedShot.face_to_target_deg || null,
          lieDeg: validatedShot.lie_deg || null,
          loftDeg: validatedShot.loft_deg || null,
          faceImpactHMm: validatedShot.face_impact_h_mm || null,
          faceImpactVMm: validatedShot.face_impact_v_mm || null,
          closureRateDps: validatedShot.closure_rate_dps || null,
        },
      });

      inserted++;
    } catch (error) {
      console.error(`❌ Error on row ${index + 1}:`, error instanceof Error ? error.message : error);
      errors++;
    }
  }

  console.log('\n📈 Import Summary:');
  console.log(`   ✅ Inserted: ${inserted} shots`);
  console.log(`   ⏭️  Skipped: ${skipped} shots (duplicates)`);
  console.log(`   ❌ Errors: ${errors} shots`);
  console.log(`\n🎯 Session ID: ${session.id}`);
  
  await prisma.$disconnect();
}

// Run the import
importPracticeCSV().catch((error) => {
  console.error('\n❌ Import failed:', error);
  process.exit(1);
});
