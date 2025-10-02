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
    <div className="bg-white rounded-lg shadow p-4 mb-6">
      <div className="flex flex-wrap items-center gap-2 mb-3">
        {/* All Shots Button */}
        <button
          onClick={() => onSelectCategory(null)}
          className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
            selectedCategory === null
              ? "bg-blue-100 text-blue-800 border-2 border-blue-300"
              : "bg-gray-100 text-gray-700 hover:bg-gray-200 border-2 border-transparent"
          }`}
        >
          All Shots ({totalShots})
        </button>

        {/* Individual Club Group Buttons */}
        {clubGroups.map(({ category, count, displayName, color }) => (
          <button
            key={category}
            onClick={() => onSelectCategory(category)}
            className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors border-2 ${
              selectedCategory === category
                ? "text-white border-transparent"
                : "text-gray-700 hover:bg-gray-50 border-transparent"
            }`}
            style={{
              backgroundColor: selectedCategory === category ? color : undefined,
            }}
          >
            {displayName} ({count})
          </button>
        ))}
      </div>

      <div className="text-xs text-gray-500">
        Filter shots by club type to analyze dispersion patterns and performance
      </div>
    </div>
  );
}
