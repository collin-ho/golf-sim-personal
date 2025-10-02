'use client';

import Link from "next/link";
import { useState, useEffect } from "react";
import { format } from "date-fns";
import { ScoreButton } from "@/components/ScoreButton";
import { DeleteButton } from "@/components/DeleteButton";
import { Sidebar } from "@/components/Sidebar";

type Session = {
  id: string;
  date: string;
  drill?: { name: string };
  _count: { shots: number };
  scores: Array<{ normalizedScore: number }>;
  notes?: string;
  envJson?: any;
};

export default function SessionsPage() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/sessions', { cache: 'no-store' })
      .then(res => res.ok ? res.json() : [])
      .then(data => {
        setSessions(data);
        setLoading(false);
      })
      .catch(error => {
        console.error("Failed to fetch sessions:", error);
        setLoading(false);
      });
  }, []);

  if (loading) {
    return (
      <>
        <Sidebar />
        <div className="min-h-screen bg-slate-900 pl-16 flex items-center justify-center">
          <div className="text-center">
            <p className="text-slate-400">Loading...</p>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <Sidebar />
      <div className="min-h-screen bg-slate-900 pl-16">
        <div className="max-w-7xl mx-auto px-6 py-8">
          <div className="bg-slate-800 rounded-lg border border-slate-700 p-6 mb-6">
            <div className="flex justify-between items-start">
              <div>
                <h1 className="text-2xl font-bold text-slate-100 mb-2">
                  All Practice Sessions
                </h1>
                <p className="text-slate-400 text-sm">
                  View all your practice sessions analyzed and scored.
                </p>
              </div>
              <div className="flex gap-3">
                <Link
                  href="/"
                  className="px-4 py-2 bg-slate-700 text-slate-200 rounded-lg hover:bg-slate-600 transition-colors font-medium text-sm"
                >
                  ← Dashboard
                </Link>
                <Link
                  href="/upload"
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium text-sm"
                >
                  Upload Data
                </Link>
              </div>
            </div>
          </div>

          <div className="bg-slate-800 rounded-lg border border-slate-700 p-6">
            <h2 className="text-lg font-semibold text-slate-100 mb-4">
              Sessions ({sessions.length})
            </h2>

            {sessions.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-slate-400 mb-4">No sessions found.</p>
                <p className="text-sm text-slate-500">
                  Import a session using:{" "}
                  <code className="bg-slate-700 px-2 py-1 rounded text-slate-300 text-xs">
                    npm run import:practice --file fixtures/practice/wedge_combine_30_shots.csv
                  </code>
                </p>
              </div>
            ) : (
              <div className="space-y-2">
              {sessions.map((session: Session) => {
                const envJson = session.envJson || {};
                const fileName = envJson.source_file || '';
                const sessionTime = format(new Date(session.date), "MMM d, yyyy 'at' h:mm a");
                const sessionId = session.id.slice(-6);

                return (
                  <Link
                    key={session.id}
                    href={`/sessions/${session.id}`}
                    className="block p-4 border border-slate-600 rounded-lg hover:border-blue-500 hover:bg-slate-700 transition-colors"
                  >
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="text-base font-semibold text-slate-100">
                            {session.drill?.name || "Practice Session"}
                          </h3>
                          <span className="text-xs text-slate-500 font-mono">
                            #{sessionId}
                          </span>
                        </div>
                        <p className="text-sm text-slate-400 mb-1">
                          {sessionTime} • {session._count.shots} shots
                        </p>
                        {fileName && (
                          <p className="text-xs text-slate-500">
                            {fileName}
                          </p>
                        )}
                        {session.notes && (
                          <p className="text-xs text-slate-400 mt-1 italic">
                            "{session.notes.slice(0, 60)}{session.notes.length > 60 ? '...' : ''}"
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 ml-4">
                        {session.scores[0] && (
                          <div className="text-right">
                            <div className="text-2xl font-bold text-emerald-400">
                              {session.scores[0].normalizedScore.toFixed(1)}
                            </div>
                            <div className="text-xs text-slate-500">/100</div>
                          </div>
                        )}
                        {!session.scores[0] && (
                          <ScoreButton sessionId={session.id} />
                        )}
                        <DeleteButton
                          itemId={session.id}
                          itemType="session"
                          itemName={`${session.drill?.name || "Practice Session"} - ${sessionTime}`}
                        />
                      </div>
                    </div>
                  </Link>
                );
              })}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

