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
    <div className="bg-slate-800 rounded-lg border border-slate-700 p-4 mb-6">
      <div className="flex flex-wrap items-center gap-2 mb-3">
        {/* All Shots Button */}
        <button
          onClick={() => onSelectCategory(null)}
          className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
            selectedCategory === null
              ? "bg-blue-600 text-white"
              : "bg-slate-700 text-slate-300 hover:bg-slate-600"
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
                : "bg-slate-700 text-slate-300 hover:bg-slate-600"
            }`}
            style={{
              backgroundColor: selectedCategory === category ? color : undefined,
            }}
          >
            {displayName} ({count})
          </button>
        ))}
      </div>

      <div className="text-xs text-slate-400">
        Filter shots by club type to analyze dispersion patterns and performance
      </div>
    </div>
  );
}
