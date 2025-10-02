// Club grouping utilities for round analytics
// Groups clubs into meaningful categories for analysis

export type ClubCategory = 'driver' | 'fairway_wood' | 'hybrid' | 'iron' | 'wedge' | 'unknown';

export interface ClubGroup {
  category: ClubCategory;
  clubs: string[];
  displayName: string;
  color: string;
}

// Standard club groupings for golf analytics
export const CLUB_GROUPS: Record<ClubCategory, ClubGroup> = {
  driver: {
    category: 'driver',
    clubs: ['Dr', '1W'],
    displayName: 'Driver',
    color: '#ef4444', // red-500
  },
  fairway_wood: {
    category: 'fairway_wood',
    clubs: ['3W', '5W', '7W', '2W', '4W', '6W'],
    displayName: 'Fairway Woods',
    color: '#f97316', // orange-500
  },
  hybrid: {
    category: 'hybrid',
    clubs: ['3H', '4H', '5H', '2H', '6H'],
    displayName: 'Hybrids',
    color: '#eab308', // yellow-500
  },
  iron: {
    category: 'iron',
    clubs: ['3i', '4i', '5i', '6i', '7i', '8i', '9i', '2i'],
    displayName: 'Irons',
    color: '#22c55e', // green-500
  },
  wedge: {
    category: 'wedge',
    clubs: ['PW', 'GW', 'SW', 'LW'],
    displayName: 'Wedges',
    color: '#3b82f6', // blue-500
  },
  unknown: {
    category: 'unknown',
    clubs: [],
    displayName: 'Other',
    color: '#6b7280', // gray-500
  },
};

/**
 * Categorize a club string into a club group
 */
export function categorizeClub(club: string): ClubCategory {
  // Normalize club string (remove spaces, lowercase)
  const normalized = club.replace(/\s+/g, '').toLowerCase();

  // Check each group
  for (const [category, group] of Object.entries(CLUB_GROUPS)) {
    if (group.clubs.some(c => c.toLowerCase() === normalized)) {
      return category as ClubCategory;
    }
  }

  return 'unknown';
}

/**
 * Group round shots by club category
 */
export function groupShotsByClub(shots: any[]) {
  const groups: Record<ClubCategory, any[]> = {
    driver: [],
    fairway_wood: [],
    hybrid: [],
    iron: [],
    wedge: [],
    unknown: [],
  };

  shots.forEach(shot => {
    const category = categorizeClub(shot.club);
    groups[category].push(shot);
  });

  return groups;
}

/**
 * Get active club groups (those with shots)
 */
export function getActiveClubGroups(shots: any[]) {
  const grouped = groupShotsByClub(shots);
  return Object.entries(grouped)
    .filter(([_, shots]) => shots.length > 0)
    .map(([category, shots]) => ({
      category: category as ClubCategory,
      shots,
      count: shots.length,
      group: CLUB_GROUPS[category as ClubCategory],
    }));
}
