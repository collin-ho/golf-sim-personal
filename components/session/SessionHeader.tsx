// Session Header Component
// Displays session metadata (date, drill, club, shot count)

import { format } from "date-fns";
import Link from "next/link";
import { Calendar, ArrowLeft } from "lucide-react";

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
    <div className="bg-slate-800 border border-slate-700 rounded-lg p-4 mb-4">
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-xl font-semibold text-slate-100 mb-2">
            {drillName || "Practice Session"}
          </h1>
          <div className="flex items-center gap-4 text-sm text-slate-400">
            <span className="flex items-center gap-1.5">
              <Calendar className="w-4 h-4" />
              {format(date, "MMM d, yyyy h:mm a")}
            </span>
            <span className="bg-slate-700 px-2 py-0.5 rounded text-slate-200">
              {club}
            </span>
            <span className="bg-slate-700 px-2 py-0.5 rounded text-slate-200">
              {shotCount} shots
            </span>
          </div>
        </div>
        {backToDashboard && (
          <Link
            href="/"
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-700 text-slate-200 rounded-lg hover:bg-slate-600 transition-colors text-sm"
          >
            <ArrowLeft className="w-4 h-4" />
            Dashboard
          </Link>
        )}
      </div>
      {notes && (
        <p className="mt-3 text-sm text-slate-400 border-l-2 border-slate-600 pl-3 py-1">
          {notes}
        </p>
      )}
    </div>
  );
}
