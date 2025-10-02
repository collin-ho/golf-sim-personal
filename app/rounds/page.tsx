// Rounds List Page
// Refs: Blueprint §13 M3, Appendix E

import Link from "next/link";
import { format } from "date-fns";
import { DeleteButton } from "@/components/DeleteButton";
import { Sidebar } from "@/components/Sidebar";

async function getRounds() {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
  try {
    const res = await fetch(`${baseUrl}/api/rounds`, {
      cache: "no-store",
    });
    if (!res.ok) return [];
    return res.json();
  } catch (error) {
    console.error("Failed to fetch rounds:", error);
    return [];
  }
}

export default async function RoundsPage() {
  const rounds = await getRounds();

  return (
    <>
      <Sidebar />
      <div className="min-h-screen bg-slate-900 pl-16">
        <div className="max-w-7xl mx-auto px-6 py-8">
          <div className="bg-slate-800 rounded-lg border border-slate-700 p-6 mb-6">
            <div className="flex justify-between items-start mb-6">
              <div>
                <h1 className="text-2xl font-bold text-slate-100 mb-2">
                  Rounds
                </h1>
                <p className="text-slate-400 text-sm">
                  Course performance and round analytics
                </p>
              </div>
              <Link
                href="/"
                className="px-4 py-2 bg-slate-700 text-slate-200 rounded-lg hover:bg-slate-600 transition-colors font-medium text-sm"
              >
                ← Dashboard
              </Link>
            </div>

            {rounds.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-slate-400 mb-4">No rounds found.</p>
                <p className="text-sm text-slate-500">
                  Import a round using:{" "}
                  <code className="bg-slate-700 px-2 py-1 rounded text-slate-300 text-xs">
                    npm run import:round --file fixtures/rounds/18_hole_baseline.csv
                  </code>
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {rounds.map((round: any) => {
                  const roundDate = format(new Date(round.date), "MMM d, yyyy");
                  const scoreToPar = round.stats.scoreRelativeToPar;
                  const scoringColor = 
                    scoreToPar === null ? "text-slate-400" :
                    scoreToPar < 0 ? "text-emerald-400" :
                    scoreToPar === 0 ? "text-blue-400" :
                    "text-red-400";

                  return (
                    <Link
                      key={round.id}
                      href={`/rounds/${round.id}`}
                      className="block p-4 border border-slate-600 rounded-lg hover:border-blue-500 hover:bg-slate-700 transition-colors"
                    >
                      <div className="flex justify-between items-start">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            <h3 className="text-base font-semibold text-slate-100">
                              {round.course || "Unknown Course"}
                            </h3>
                            {round.tees && (
                              <span className="px-2 py-0.5 bg-slate-700 text-slate-300 text-xs rounded">
                                {round.tees}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-4 text-sm text-slate-400">
                            <span>{roundDate}</span>
                            <span>{round.stats.holesPlayed} holes</span>
                            <span>{round._count.shots} shots</span>
                          </div>
                          {round.slope && round.rating && (
                            <p className="text-xs text-slate-500 mt-1">
                              Slope: {round.slope} • Rating: {round.rating}
                            </p>
                          )}
                        </div>
                        
                        <div className="flex items-center gap-2 ml-4">
                          {round.stats.totalScore !== null && (
                            <div className="text-right">
                              <div className={`text-2xl font-bold ${scoringColor}`}>
                                {round.stats.totalScore.toFixed(1)}
                              </div>
                              <div className="text-xs text-slate-500">
                                Par {round.stats.totalPar}
                              </div>
                              {scoreToPar !== null && (
                                <div className={`text-sm font-medium ${scoringColor}`}>
                                  {scoreToPar > 0 ? '+' : ''}{scoreToPar}
                                </div>
                              )}
                            </div>
                          )}
                          
                          {round.stats.totalScore === null && (
                            <div className="text-right">
                              <div className="text-sm text-slate-500">
                                No scoring data
                              </div>
                            </div>
                          )}
                          
                          <DeleteButton 
                            itemId={round.id}
                            itemType="round"
                            itemName={`${round.course || "Unknown Course"} - ${roundDate}`}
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

