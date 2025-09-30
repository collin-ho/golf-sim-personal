// Homepage - Sessions List
// Temporary page to navigate to session detail views

import Link from "next/link";
import { format } from "date-fns";

async function getSessions() {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
  try {
    const res = await fetch(`${baseUrl}/api/sessions`, {
      cache: "no-store",
    });
    if (!res.ok) return [];
    return res.json();
  } catch (error) {
    console.error("Failed to fetch sessions:", error);
    return [];
  }
}

export default async function HomePage() {
  const sessions = await getSessions();

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="bg-white rounded-lg shadow p-6 mb-6">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            FSX Practice App
          </h1>
          <p className="text-gray-600">
            Your golf practice sessions analyzed and scored.
          </p>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">
            Practice Sessions
          </h2>

          {sessions.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-gray-500 mb-4">No sessions found.</p>
              <p className="text-sm text-gray-400">
                Import a session using:{" "}
                <code className="bg-gray-100 px-2 py-1 rounded">
                  npm run import:practice --file fixtures/practice/wedge_combine_30_shots.csv
                </code>
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {sessions.map((session: any) => (
                <Link
                  key={session.id}
                  href={`/sessions/${session.id}`}
                  className="block p-4 border border-gray-200 rounded-lg hover:border-blue-500 hover:shadow-md transition"
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="text-lg font-semibold text-gray-900">
                        {session.drill?.name || "Practice Session"}
                      </h3>
                      <p className="text-sm text-gray-600">
                        {format(new Date(session.date), "MMMM d, yyyy")} •{" "}
                        {session._count.shots} shots
                      </p>
                    </div>
                    {session.scores[0] && (
                      <div className="text-right">
                        <div className="text-2xl font-bold text-blue-600">
                          {session.scores[0].normalizedScore.toFixed(1)}
                        </div>
                        <div className="text-xs text-gray-500">/100</div>
                      </div>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
