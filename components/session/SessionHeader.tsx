// Session Header Component
// Displays session metadata (date, drill, club, shot count)

import { format } from "date-fns";
import Link from "next/link";

interface SessionHeaderProps {
  date: Date;
  drillName?: string;
  club: string;
  shotCount: number;
  notes?: string;
  backToDashboard?: boolean;
}

export function SessionHeader({
  date,
  drillName,
  club,
  shotCount,
  notes,
  backToDashboard = false,
}: SessionHeaderProps) {
  // Check if multi-club (contains comma)
  const isMultiClub = club.includes(",");
  
  return (
    <div className="bg-gradient-to-r from-blue-600 to-blue-800 text-white rounded-lg shadow-lg p-4 mb-4">
      <div className="flex justify-between items-start">
        <div className="flex items-center gap-2">
          <span className="text-2xl">🏌️</span>
          <h1 className="text-xl font-bold">
            {drillName || "Practice Session"}
          </h1>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-3 text-xs text-blue-100">
            <span className="flex items-center gap-1">
              <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M6 2a1 1 0 00-1 1v1H4a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm0 5a1 1 0 000 2h8a1 1 0 100-2H6z" clipRule="evenodd" />
              </svg>
              {format(date, "MMM d, yyyy h:mm a")}
            </span>
            <span className="bg-blue-700 px-2 py-0.5 rounded-full font-medium">
              {isMultiClub ? "🎯 " : ""}
              {club}
            </span>
            <span className="bg-blue-700 px-2 py-0.5 rounded-full font-medium">
              {shotCount} shots
            </span>
          </div>
          {backToDashboard && (
            <Link
              href="/"
              className="px-4 py-2 bg-white text-gray-700 rounded hover:bg-gray-100 transition font-medium text-sm"
            >
              ← Back to Dashboard
            </Link>
          )}
        </div>
      </div>
      {notes && (
        <p className="mt-2 text-xs text-blue-50 border-l-2 border-blue-300 pl-3 py-1">
          {notes}
        </p>
      )}
    </div>
  );
}
