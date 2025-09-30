#!/usr/bin/env tsx

/**
 * Load Drills into Database
 * Reads drill JSON files and upserts them into the Drill table
 */

import { prisma } from '@/server/prisma';
import { zDrillRegistry, zDrillRules } from '@/schemas/zod/drill';
import fs from 'node:fs';
import path from 'node:path';

async function loadDrills() {
  console.log('📚 Loading drills into database\n');

  const registryPath = path.join(process.cwd(), 'drills', 'index.json');
  const registryJson = JSON.parse(fs.readFileSync(registryPath, 'utf-8'));
  const registry = zDrillRegistry.parse(registryJson);

  let loaded = 0;
  let updated = 0;

  for (const entry of registry.drills) {
    const drillPath = path.join(process.cwd(), 'drills', entry.id + '.json');
    
    if (!fs.existsSync(drillPath)) {
      console.warn(`⚠️  Drill file not found: ${drillPath}`);
      continue;
    }

    const drillJson = JSON.parse(fs.readFileSync(drillPath, 'utf-8'));
    const drillRules = zDrillRules.parse(drillJson);

    const existing = await prisma.drill.findUnique({
      where: { drillCode: drillRules.id },
    });

    const drill = await prisma.drill.upsert({
      where: { drillCode: drillRules.id },
      update: {
        name: drillRules.name,
        description: drillRules.description || null,
        rulesJson: drillJson,
        status: drillRules.status,
        version: drillRules.version,
      },
      create: {
        drillCode: drillRules.id,
        name: drillRules.name,
        description: drillRules.description || null,
        rulesJson: drillJson,
        status: drillRules.status,
        version: drillRules.version,
      },
    });

    if (existing) {
      console.log(`   ↻ Updated: ${drillRules.id} - ${drillRules.name}`);
      updated++;
    } else {
      console.log(`   ✅ Loaded: ${drillRules.id} - ${drillRules.name}`);
      loaded++;
    }
  }

  console.log(`\n📊 Summary: ${loaded} loaded, ${updated} updated`);
  
  await prisma.$disconnect();
}

loadDrills().catch((error) => {
  console.error('❌ Error loading drills:', error);
  process.exit(1);
});
