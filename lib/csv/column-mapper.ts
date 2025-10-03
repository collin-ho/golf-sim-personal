import practiceColumnMap from '@/schemas/json/practice-column-map.json';

/**
 * Column Mapper Utility
 * Normalizes FSX CSV headers to internal field names
 * Refs: Blueprint Appendix C, ADR-001
 */

type ColumnMap = Record<string, string>;

/**
 * Apply column mapping to a raw CSV row
 * @param rawRow - Object with FSX headers as keys
 * @param columnMap - Mapping from FSX headers to normalized field names
 * @returns Object with normalized field names
 */
export function applyColumnMapping(
  rawRow: Record<string, any>,
  columnMap: ColumnMap
): Record<string, any> {
  const mapped: Record<string, any> = {};

  for (const [fsx_header, value] of Object.entries(rawRow)) {
    // Remove BOM (Byte Order Mark) if present at start of header
    const cleanHeader = fsx_header.replace(/^\ufeff/, '');
    const normalized_field = columnMap[cleanHeader];
    
    if (normalized_field) {
      mapped[normalized_field] = value;
    } else {
      // Keep unmapped columns as-is (lowercase with underscores)
      const fallback = cleanHeader
        .toLowerCase()
        .replace(/[^\w]+/g, '_')
        .replace(/^_|_$/g, '');
      mapped[fallback] = value;
    }
  }

  return mapped;
}

/**
 * Apply practice CSV column mapping
 */
export function mapPracticeRow(rawRow: Record<string, any>): Record<string, any> {
  return applyColumnMapping(rawRow, practiceColumnMap.columnMap);
}

/**
 * Coerce string values to appropriate types
 * FSX CSVs export numbers as strings with various formats
 */
export function coerceTypes(row: Record<string, any>): Record<string, any> {
  const coerced: Record<string, any> = {};

  for (const [key, value] of Object.entries(row)) {
    // Handle empty strings and null
    if (value === '' || value === null || value === undefined) {
      coerced[key] = null;
      continue;
    }

    // Try to parse as number if it looks like one
    if (typeof value === 'string') {
      const trimmed = value.trim();
      
      // Skip if it's clearly text
      if (key === 'club' || key === 'club_type' || key === 'ts') {
        coerced[key] = trimmed;
        continue;
      }

      // Try parsing number
      const num = parseFloat(trimmed.replace(/,/g, ''));
      if (!isNaN(num) && trimmed !== '') {
        coerced[key] = num;
      } else {
        coerced[key] = trimmed;
      }
    } else {
      coerced[key] = value;
    }
  }

  return coerced;
}

/**
 * Detect always-zero fields in a dataset
 * Used to populate session.envJson.unavailable_fields
 * Refs: Blueprint §3 (Null/Zero field policy)
 */
export function detectUnavailableFields(
  rows: Record<string, any>[],
  candidateFields: string[]
): string[] {
  const unavailable: string[] = [];

  for (const field of candidateFields) {
    const allZeroOrNull = rows.every(row => {
      const val = row[field];
      return val === null || val === 0 || val === '0' || val === '';
    });

    if (allZeroOrNull) {
      unavailable.push(field);
    }
  }

  return unavailable;
}
