// Round Upload API - Process round CSV and create round
// Refs: Blueprint §13 M3, Appendix E, v0.9.3

import { prisma } from "@/server/prisma";
import { NextResponse } from "next/server";
import crypto from "crypto";

type RoundUploadRequest = {
  fileName: string;
  shots: any[]; // Raw CSV rows with round data
  notes?: string;
};

export async function POST(request: Request) {
  try {
    const body: RoundUploadRequest = await request.json();
    const { fileName, shots, notes } = body;

    if (!shots || shots.length === 0) {
      return NextResponse.json(
        { error: 'No shots provided' },
        { status: 400 }
      );
    }

    // Extract round metadata from first row
    const firstRow = shots[0];
    const fsxSessionId = firstRow.session_id || null;
    const courseName = firstRow.session_course || null;
    const sessionDate = firstRow.session_date || null;
    const sessionPar = firstRow.session_par ? parseInt(firstRow.session_par) : null;
    const sessionTees = firstRow.session_tees || null;

    // Generate round hash for idempotency
    const hashInput = `${fileName}|${fsxSessionId || ''}|${shots.length}`;
    const roundHash = crypto.createHash('sha256').update(hashInput).digest('hex').substring(0, 16);

    // Check for duplicate
    if (fsxSessionId) {
      const existing = await prisma.round.findFirst({
        where: {
          weatherJson: {
            path: ['fsx_session_id'],
            equals: fsxSessionId,
          },
        },
      });

      if (existing) {
        return NextResponse.json(
          { error: 'Round already exists', roundId: existing.id },
          { status: 409 }
        );
      }
    }

    // Get or create default user
    const defaultUser = await prisma.user.upsert({
      where: { email: 'demo@fsx-practice.local' },
      update: {},
      create: { email: 'demo@fsx-practice.local' },
    });

    // Group shots by hole
    const holeGroups = new Map<number, any[]>();
    for (const shot of shots) {
      const hole = parseInt(shot.hole);
      if (!holeGroups.has(hole)) {
        holeGroups.set(hole, []);
      }
      holeGroups.get(hole)!.push(shot);
    }

    // Create round with holes and shots in transaction
    const round = await prisma.$transaction(async (tx) => {
      // Create round
      const newRound = await tx.round.create({
        data: {
          userId: defaultUser.id,
          course: courseName,
          tees: sessionTees,
          date: sessionDate ? new Date(sessionDate) : new Date(),
          weatherJson: {
            fsx_session_id: fsxSessionId,
            round_hash: roundHash,
            source_file: fileName,
            session_par: sessionPar,
          },
        },
      });

      // Create holes and shots
      const holesData: any[] = [];
      const shotsData: any[] = [];

      for (const [holeNumber, holeShots] of holeGroups.entries()) {
        const firstShot = holeShots[0];
        const holePar = firstShot.hole_par ? parseInt(firstShot.hole_par) : null;
        const autoPutts = firstShot.auto_putt_strokes ? parseInt(firstShot.auto_putt_strokes) : null;

        // Use scraped hole_score if available (decimal scores from FSX scorecard)
        // Otherwise calculate: shots in CSV + auto putts
        // Refs: ADR-004 (Decimal Scoring)
        const holeScore = firstShot.hole_score 
          ? parseFloat(firstShot.hole_score)
          : holeShots.length + (autoPutts || 0);

        // Calculate FIR (par 4/5 only, tee shot must land in Fairway)
        let fir: boolean | null = null;
        if (holePar === 4 || holePar === 5) {
          const teeShot = holeShots[0]; // First shot is tee shot
          fir = teeShot.result === 'Fairway';
        }

        // Calculate GIR (reached green in regulation: par - 2 or fewer strokes)
        let gir: boolean | null = null;
        if (holePar) {
          const greenShotIndex = holeShots.findIndex((s: any) => s.result === 'Green');
          if (greenShotIndex >= 0) {
            const shotsToGreen = greenShotIndex + 1; // Convert 0-based index to shot count
            gir = shotsToGreen <= (holePar - 2);
          } else {
            gir = false; // Never reached green
          }
        }

        // Create hole record
        holesData.push({
          roundId: newRound.id,
          hole: holeNumber,
          par: holePar,
          score: holeScore,
          putts: autoPutts,
          fir,
          gir,
        });

        // Create shot records
        for (const shot of holeShots) {
          const shotId = shot.shot_id || null;
          const dedupeKey = shotId
            ? `${fsxSessionId}|${shotId}`
            : crypto
                .createHash('sha256')
                .update(`${newRound.id}|${holeNumber}|${shot.shot}|${shot.club}|${shot.carry_yd}|${shot.total_yd}|${shot.offline_yd}`)
                .digest('hex');

          shotsData.push({
            roundId: newRound.id,
            dedupeKey,
            fsxSessionId: fsxSessionId,
            fsxShotId: shotId,
            hole: holeNumber,
            holePar: holePar,
            autoPuttStrokes: autoPutts,
            shotIndex: parseInt(shot.shot) || 1,
            club: shot.club,
            result: shot.result || null,
            carryYd: parseFloat(shot.carry_yd),
            totalYd: parseFloat(shot.total_yd),
            offlineYd: parseFloat(shot.offline_yd),
            ballSpeedMph: shot.ball_speed_mph ? parseFloat(shot.ball_speed_mph) : null,
            launchDeg: shot.launch_deg ? parseFloat(shot.launch_deg) : null,
            totalSpinRpm: shot.total_spin_rpm ? parseFloat(shot.total_spin_rpm) : null,
            backSpinRpm: shot.back_spin_rpm ? parseFloat(shot.back_spin_rpm) : null,
            sideSpinRpm: shot.side_spin_rpm ? parseFloat(shot.side_spin_rpm) : null,
            pushPullDeg: shot.push_pull_deg ? parseFloat(shot.push_pull_deg) : null,
            descentDeg: shot.descent_deg ? parseFloat(shot.descent_deg) : null,
            peakHeightYd: shot.peak_height_yd ? parseFloat(shot.peak_height_yd) : null,
            clubSpeedMph: shot.club_speed_mph ? parseFloat(shot.club_speed_mph) : null,
            clubSpeedImpactMph: shot.club_speed_impact_mph ? parseFloat(shot.club_speed_impact_mph) : null,
            smash: shot.smash ? parseFloat(shot.smash) : null,
            aoaDeg: shot.aoa_deg ? parseFloat(shot.aoa_deg) : null,
            clubPathDeg: shot.club_path_deg ? parseFloat(shot.club_path_deg) : null,
          });
        }
      }

      // Insert all holes
      await tx.roundHole.createMany({
        data: holesData,
      });

      // Insert all shots
      await tx.roundShot.createMany({
        data: shotsData,
      });

      return newRound;
    });

    console.log(`✅ Round uploaded: ${round.course || 'Unknown'} - ${shots.length} shots, ${holeGroups.size} holes`);

    return NextResponse.json({
      success: true,
      roundId: round.id,
      course: courseName,
      holes: holeGroups.size,
      shots: shots.length,
    });

  } catch (error) {
    console.error("Round upload failed:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Round upload failed" },
      { status: 500 }
    );
  }
}
