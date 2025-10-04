"use client";

import { CLUB_GROUPS, type ClubCategory } from "@/lib/stats/club-groups";

interface ClubGroupData {
  category: ClubCategory;
  count: number;
  displayName: string;
  color: string;
}

interface RoundClubTabsProps {
  clubGroups: ClubGroupData[];
  selectedCategory: ClubCategory | null;
  onSelectCategory: (category: ClubCategory | null) => void;
  totalShots: number;
}

export function RoundClubTabs({
  clubGroups,
  selectedCategory,
  onSelectCategory,
  totalShots,
}: RoundClubTabsProps) {
  return (
    <div className="bg-neutral-900 rounded-lg border border-neutral-800 p-4 mb-6">
      <div className="flex flex-wrap items-center gap-2 mb-3">
        {/* All Shots Button */}
        <button
          onClick={() => onSelectCategory(null)}
          className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
            selectedCategory === null
              ? "bg-blue-600 text-white"
              : "bg-neutral-800 text-neutral-300 hover:bg-neutral-700"
          }`}
        >
          All Shots ({totalShots})
        </button>

        {/* Individual Club Group Buttons */}
        {clubGroups.map(({ category, count, displayName, color }) => (
          <button
            key={category}
            onClick={() => onSelectCategory(category)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              selectedCategory === category
                ? "text-white"
                : "bg-neutral-800 text-neutral-300 hover:bg-neutral-700"
            }`}
            style={{
              backgroundColor: selectedCategory === category ? color : undefined,
            }}
          >
            {displayName} ({count})
          </button>
        ))}
      </div>

      <div className="text-xs text-neutral-400">
        Filter shots by club type to analyze dispersion patterns and performance
      </div>
    </div>
  );
}
