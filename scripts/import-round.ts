#!/usr/bin/env tsx

/**
 * Round CSV Importer
 * 
 * Imports FSX Play round CSV exports (from fsx_round_export.js) into the database
 * Refs: Blueprint Appendix E, Implementation Manual §4
 * 
 * Usage:
 *   pnpm import:round --file path/to/round.csv [--user-id <id>]
 * 
 * Example:
 *   pnpm import:round --file fixtures/rounds/18_hole_baseline.csv
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { parse } from 'csv-parse/sync';
import { prisma } from '@/server/prisma';
import { coerceTypes } from '@/lib/csv/column-mapper';
import { zRoundShot } from '@/schemas/zod/round';

// ============================================================================
// CLI ARGS
// ============================================================================

const args = process.argv.slice(2);
const fileIndex = args.indexOf('--file');
const userIdIndex = args.indexOf('--user-id');

if (fileIndex === -1) {
  console.error('❌ Error: --file argument is required');
  console.log('\nUsage:');
  console.log('  pnpm import:round --file <path-to-csv> [--user-id <id>]');
  console.log('\nExample:');
  console.log('  pnpm import:round --file fixtures/rounds/18_hole_baseline.csv');
  process.exit(1);
}

const filePath = args[fileIndex + 1];
const userId = userIdIndex !== -1 ? args[userIdIndex + 1] : null;

if (!filePath) {
  console.error('❌ Error: File path is required after --file');
  process.exit(1);
}

// ============================================================================
// MAIN IMPORT LOGIC
// ============================================================================

async function importRoundCSV() {
  console.log('⛳ FSX Round CSV Importer\n');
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

  console.log(`📊 Parsed ${rawRows.length} shots\n`);

  if (rawRows.length === 0) {
    console.error('❌ Error: CSV file is empty');
    process.exit(1);
  }

  // Apply type coercion (headers already normalized by fsx_round_export.js)
  const typedRows = rawRows.map((row: any) => coerceTypes(row));

  // Extract round metadata
  const firstRow = typedRows[0];
  const fsxSessionId = firstRow.session_id || null;
  const courseName = firstRow.session_course || null;
  const sessionDate = firstRow.session_date || null;
  const sessionPar = firstRow.session_par || null;
  const sessionTees = firstRow.session_tees || null;

  console.log(`🏌️  Round Info:`);
  console.log(`   FSX Session: ${fsxSessionId || '(not set)'}`);
  console.log(`   Course: ${courseName || '(not set)'}`);
  console.log(`   Date: ${sessionDate || '(not set)'}`);
  console.log(`   Par: ${sessionPar || '(not set)'} • Tees: ${sessionTees || '(not set)'}`);
  console.log();

  // Get or create user
  let actualUserId = userId;
  if (!actualUserId) {
    const defaultUser = await prisma.user.upsert({
      where: { email: 'default@fsx-practice.local' },
      update: {},
      create: { email: 'default@fsx-practice.local' },
    });
    actualUserId = defaultUser.id;
    console.log(`👤 Using default user: ${actualUserId}\n`);
  }

  // Generate round hash for idempotency
  const filename = path.basename(filePath);
  const roundHash = crypto
    .createHash('sha256')
    .update(`${filename}|${fsxSessionId || ''}|${typedRows.length}`)
    .digest('hex')
    .substring(0, 16);

  console.log(`🔑 Round hash: ${roundHash}`);

  // Check for existing round with same FSX session
  if (fsxSessionId) {
    const existingRound = await prisma.round.findFirst({
      where: {
        userId: actualUserId,
        weatherJson: {
          path: ['fsx_session_id'],
          equals: fsxSessionId,
        },
      },
    });

    if (existingRound) {
      console.log(`⚠️  Round already imported (FSX session: ${fsxSessionId})`);
      console.log(`   Round ID: ${existingRound.id}`);
      console.log(`   Use --force to reimport (not yet implemented)`);
      process.exit(0);
    }
  }

  // Create round
  const round = await prisma.round.create({
    data: {
      userId: actualUserId,
      course: courseName,
      tees: sessionTees,
      date: sessionDate ? new Date(sessionDate) : new Date(),
      weatherJson: {
        fsx_session_id: fsxSessionId,
        round_hash: roundHash,
        source_file: filename,
      },
    },
  });

  console.log(`✅ Created round: ${round.id}\n`);

  // Group shots by hole and import
  const holeGroups = new Map<number, any[]>();
  for (const row of typedRows) {
    const hole = row.hole;
    if (!holeGroups.has(hole)) {
      holeGroups.set(hole, []);
    }
    holeGroups.get(hole)!.push(row);
  }

  console.log(`📍 Found ${holeGroups.size} holes\n`);

  let holesCreated = 0;
  let shotsInserted = 0;
  let shotsSkipped = 0;
  let errors = 0;

  // Process each hole
  for (const [holeNumber, holeShots] of holeGroups) {
    try {
      const firstShot = holeShots[0];

      // Create RoundHole record
      // Use scraped hole_score if available (decimal scores from FSX scorecard)
      // Otherwise calculate: shots in CSV + auto putts
      // Refs: ADR-004 (Decimal Scoring)
      const holeScore = firstShot.hole_score ?? (holeShots.length + (firstShot.auto_putt_strokes || 0));

      // Calculate FIR (par 4/5 only, tee shot must land in Fairway)
      let fir: boolean | null = null;
      const holePar = firstShot.hole_par;
      if (holePar === 4 || holePar === 5) {
        const teeShot = holeShots[0];
        fir = teeShot.result === 'Fairway';
      }

      // Calculate GIR (reached green in regulation: par - 2 or fewer strokes)
      let gir: boolean | null = null;
      if (holePar) {
        const greenShotIndex = holeShots.findIndex((s: any) => s.result === 'Green');
        if (greenShotIndex >= 0) {
          const shotsToGreen = greenShotIndex + 1;
          gir = shotsToGreen <= (holePar - 2);
        } else {
          gir = false; // Never reached green
        }
      }

      const roundHole = await prisma.roundHole.upsert({
        where: {
          roundId_hole: {
            roundId: round.id,
            hole: holeNumber,
          },
        },
        update: {
          par: firstShot.hole_par || null,
          score: holeScore,
          fir,
          gir,
        },
        create: {
          roundId: round.id,
          hole: holeNumber,
          par: firstShot.hole_par || null,
          score: holeScore,
          putts: firstShot.auto_putt_strokes || null,
          fir,
          gir,
        },
      });

      holesCreated++;

      // Insert shots for this hole
      for (const row of holeShots) {
        try {
          // Validate with Zod
          const validatedShot = zRoundShot.parse(row);

          // Generate dedupe key
          const dedupeKey = validatedShot.shot_id
            ? `${fsxSessionId}|${validatedShot.shot_id}`
            : crypto
                .createHash('sha256')
                .update(
                  `${round.id}|${validatedShot.hole}|${validatedShot.shot}|${validatedShot.club}|${validatedShot.carry_yd}|${validatedShot.total_yd}|${validatedShot.offline_yd}`
                )
                .digest('hex');

          // Check if shot already exists
          const exists = await prisma.roundShot.findUnique({
            where: { dedupeKey },
          });

          if (exists) {
            shotsSkipped++;
            continue;
          }

          // Insert shot
          await prisma.roundShot.create({
            data: {
              roundId: round.id,
              dedupeKey,
              fsxSessionId: validatedShot.session_id || null,
              fsxShotId: validatedShot.shot_id || null,
              hole: validatedShot.hole,
              holePar: validatedShot.hole_par || null,
              autoPuttStrokes: validatedShot.auto_putt_strokes || null,
              shotIndex: validatedShot.shot,
              club: validatedShot.club,
              result: validatedShot.result || null,
              carryYd: validatedShot.carry_yd,
              totalYd: validatedShot.total_yd,
              offlineYd: validatedShot.offline_yd,
              ballSpeedMph: validatedShot.ball_speed_mph || null,
              launchDeg: validatedShot.launch_deg || null,
              totalSpinRpm: validatedShot.total_spin_rpm || null,
              backSpinRpm: validatedShot.back_spin_rpm || null,
              sideSpinRpm: validatedShot.side_spin_rpm || null,
              pushPullDeg: validatedShot.push_pull_deg || null,
              descentDeg: validatedShot.descent_deg || null,
              peakHeightYd: validatedShot.peak_height_yd || null,
              clubSpeedMph: validatedShot.club_speed_mph || null,
              clubSpeedImpactMph: validatedShot.club_speed_impact_mph || null,
              smash: validatedShot.smash || null,
              aoaDeg: validatedShot.aoa_deg || null,
              clubPathDeg: validatedShot.club_path_deg || null,
            },
          });

          shotsInserted++;
        } catch (error) {
          console.error(`❌ Error on hole ${holeNumber}, shot ${row.shot}:`, error instanceof Error ? error.message : error);
          errors++;
        }
      }
    } catch (error) {
      console.error(`❌ Error processing hole ${holeNumber}:`, error instanceof Error ? error.message : error);
      errors++;
    }
  }

  console.log('📈 Import Summary:');
  console.log(`   ✅ Holes created: ${holesCreated}`);
  console.log(`   ✅ Shots inserted: ${shotsInserted}`);
  console.log(`   ⏭️  Shots skipped: ${shotsSkipped} (duplicates)`);
  console.log(`   ❌ Errors: ${errors}`);
  console.log(`\n⛳ Round ID: ${round.id}`);

  await prisma.$disconnect();
}

// Run the import
importRoundCSV().catch((error) => {
  console.error('\n❌ Import failed:', error);
  process.exit(1);
});
