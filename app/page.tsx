'use client';

import Link from "next/link";
import { useState, useEffect } from "react";
import { format, formatDistanceToNow } from "date-fns";
import { Sidebar } from "@/components/Sidebar";
import { ScoreButton } from "@/components/ScoreButton";
import { DeleteButton } from "@/components/DeleteButton";
import { WeatherHeroCard } from "@/components/WeatherHeroCard";

type DrillDefinition = {
  id: string;
  name: string;
  description: string;
  distances_yd?: number[];
  shots_per_distance?: number;
  upload_criteria?: {
    mapping_type: string;
    club_to_target?: Record<string, number>;
    total_shots?: number;
    shots_per_club?: number;
  };
};

type TrainingStep = 'home' | 'drill-select' | 'drill-instructions';

type Session = {
  id: string;
  date: string;
  drill?: { name: string };
  _count: { shots: number };
  scores: Array<{ normalizedScore: number }>;
  notes?: string;
  envJson?: any;
};

type Round = {
  id: string;
  course: string;
  date: string;
  stats: {
    totalPar: number;
    totalScore: number | null;
    holesPlayed: number;
    scoreRelativeToPar: number | null;
  };
  holes: Array<{ fir: boolean | null; gir: boolean | null }>;
};

const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
};

export default function HomePage() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [rounds, setRounds] = useState<Round[]>([]);
  const [drills, setDrills] = useState<DrillDefinition[]>([]);
  const [trainingStep, setTrainingStep] = useState<TrainingStep>('home');
  const [selectedDrill, setSelectedDrill] = useState<DrillDefinition | null>(null);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [greeting, setGreeting] = useState('Good morning');

  const getSessions = () => {
    return fetch('/api/sessions', { cache: 'no-store' })
      .then(res => res.ok ? res.json() : [])
      .catch(error => {
        console.error("Failed to fetch sessions:", error);
        return [];
      });
  };

  const getRounds = () => {
    return fetch('/api/rounds', { cache: 'no-store' })
      .then(res => res.ok ? res.json() : [])
      .catch(error => {
        console.error("Failed to fetch rounds:", error);
        return [];
      });
  };

  const getDrills = () => {
    return fetch('/api/drills')
      .then(res => res.ok ? res.json() : [])
      .catch(error => {
        console.error("Failed to fetch drills:", error);
        return [];
      });
  };

  useEffect(() => {
    setGreeting(getGreeting());
    Promise.all([getSessions(), getRounds(), getDrills()]).then(([sessionsData, roundsData, drillsData]) => {
      setSessions(sessionsData);
      setRounds(roundsData);
      setDrills(drillsData);
      setLoading(false);
    });
  }, []);

  const handleStartTraining = () => {
    setTrainingStep('drill-select');
  };

  const handleDrillSelect = (drill: DrillDefinition) => {
    setSelectedDrill(drill);
    setTrainingStep('drill-instructions');
  };

  const handleBackToHome = () => {
    setTrainingStep('home');
    setSelectedDrill(null);
  };

  const handleFileUpload = async (file: File) => {
    // Store file data in sessionStorage to transfer to upload page
    // We can't pass File objects via URL, so we read it as text
    try {
      const reader = new FileReader();
      reader.onload = (e) => {
        const fileData = {
          name: file.name,
          type: file.type,
          data: e.target?.result,
          timestamp: Date.now()
        };
        sessionStorage.setItem('pendingUploadFile', JSON.stringify(fileData));
        
        const url = `/upload?drillId=${selectedDrill!.id}`;
        window.location.href = url;
      };
      reader.readAsText(file);
    } catch (error) {
      console.error('Failed to prepare file:', error);
      alert('Failed to prepare file for upload. Please try again.');
    }
  };

  // Calculate quick stats
  const practiceStats = {
    totalSessions: sessions.length,
    lastSession: sessions.length > 0 ? sessions[0].date : null,
    totalBallsHit: sessions.reduce((sum, s) => sum + s._count.shots, 0),
    mostUsedClub: getMostUsedClub(sessions),
  };

  const roundsStats = {
    totalRounds: rounds.length,
    lastRound: rounds.length > 0 ? rounds[0].date : null,
  };

  const recentScore = sessions.length > 0 && sessions[0].scores[0]
    ? sessions[0].scores[0].normalizedScore
    : null;

  if (loading) {
    return (
      <div className="min-h-screen bg-neutral-950 flex items-center justify-center">
        <div className="text-center">
          <div className="text-neutral-400">Loading...</div>
        </div>
      </div>
    );
  }

  return (
    <>
      <Sidebar />

      <div className="min-h-screen bg-neutral-950">
        {/* Header with Actions */}
        <div className="px-6 pt-4 pb-2">
          <div className="flex items-center justify-end max-w-7xl mx-auto">
            <div className="flex gap-3">
              <button
                onClick={handleStartTraining}
                className="px-4 py-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700 hover:scale-105 transition-all duration-200 font-medium text-sm shadow-lg hover:shadow-blue-500/20"
              >
                Start Training
              </button>
              <Link
                href="/upload"
                className="px-4 py-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700 hover:scale-105 transition-all duration-200 font-medium text-sm shadow-lg hover:shadow-blue-500/20"
              >
                Upload Data
              </Link>
            </div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-6 py-6">
          {/* Training Flow */}
          {trainingStep === 'drill-select' && (
            <div className="bg-neutral-900 rounded-2xl border border-neutral-800 p-6 mb-6 shadow-xl">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-semibold text-white">
                  Choose a Drill to Practice
                </h2>
                <button
                  onClick={handleBackToHome}
                  className="px-3 py-1.5 text-sm text-neutral-300 hover:text-white border border-neutral-700 rounded-xl hover:bg-neutral-800 hover:scale-105 transition-all duration-200"
                >
                  ← Back
                </button>
              </div>

              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {drills.map(drill => {
                  // Safe access with fallbacks for drills without structure (e.g., DRILL-000)
                  const hasStructure = Array.isArray(drill.distances_yd) && drill.distances_yd.length > 0;
                  const totalShots = hasStructure ? (drill.distances_yd?.length || 0) * (drill.shots_per_distance || 0) : null;
                  const distancesText = hasStructure ? drill.distances_yd?.join(', ') + 'yd' : null;

                  return (
                    <div
                      key={drill.id}
                      onClick={() => handleDrillSelect(drill)}
                      className="p-4 border border-neutral-700 rounded-2xl hover:border-blue-500/50 hover:bg-neutral-800 hover:scale-[1.02] hover:shadow-xl cursor-pointer transition-all duration-200"
                    >
                      <h3 className="font-semibold text-base text-white mb-2">
                        {drill.name}
                      </h3>
                      <p className="text-sm text-neutral-300 mb-3">
                        {drill.description}
                      </p>
                      {hasStructure ? (
                        <div className="text-xs text-neutral-400 space-y-1">
                          <div>{totalShots} shots across {drill.distances_yd?.length} distances</div>
                          <div>{distancesText}</div>
                        </div>
                      ) : (
                        <div className="text-xs text-neutral-400">
                          Flexible practice - no predefined structure
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {trainingStep === 'drill-instructions' && selectedDrill && (
            <DrillInstructions
              drill={selectedDrill}
              onBack={() => setTrainingStep('drill-select')}
              onFileUpload={handleFileUpload}
            />
          )}

          {/* Dashboard Content - only show on home */}
          {trainingStep === 'home' && (
            <>
              {/* Weather Hero Card */}
              <WeatherHeroCard drills={drills} />

              {/* Quick Stats Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                {/* Practice Stats */}
                <div className="bg-neutral-900 rounded-xl border border-neutral-800 p-4 hover:border-emerald-500/30 hover:shadow-xl hover:scale-[1.02] transition-all duration-200">
                  <h3 className="text-xs font-medium text-neutral-400 uppercase tracking-wide mb-3">Practice Stats</h3>
                  <div className="space-y-1">
                    <div className="text-3xl font-bold text-white">{practiceStats.totalSessions}</div>
                    <div className="text-sm text-neutral-400">Sessions</div>
                    {practiceStats.lastSession && (
                      <div className="text-xs text-neutral-600 mt-2">
                        Last: {formatDistanceToNow(new Date(practiceStats.lastSession), { addSuffix: true })}
                      </div>
                    )}
                    <div className="text-xs text-neutral-400 mt-1">
                      {practiceStats.totalBallsHit} balls hit
                    </div>
                    {practiceStats.mostUsedClub && (
                      <div className="text-xs text-neutral-400">
                        Most used: {practiceStats.mostUsedClub}
                      </div>
                    )}
                  </div>
                </div>

                {/* Rounds Stats */}
                <div className="bg-neutral-900 rounded-xl border border-neutral-800 p-4 hover:border-blue-500/30 hover:shadow-xl hover:scale-[1.02] transition-all duration-200">
                  <h3 className="text-xs font-medium text-neutral-400 uppercase tracking-wide mb-3">Rounds Stats</h3>
                  <div className="space-y-1">
                    <div className="text-3xl font-bold text-white">{roundsStats.totalRounds}</div>
                    <div className="text-sm text-neutral-400">Rounds</div>
                    {roundsStats.lastRound && (
                      <div className="text-xs text-neutral-600 mt-2">
                        Last: {formatDistanceToNow(new Date(roundsStats.lastRound), { addSuffix: true })}
                      </div>
                    )}
                  </div>
                </div>

                {/* Recent Score */}
                <div className="bg-neutral-900 rounded-xl border border-neutral-800 p-4 hover:border-amber-500/30 hover:shadow-xl hover:scale-[1.02] transition-all duration-200">
                  <h3 className="text-xs font-medium text-neutral-400 uppercase tracking-wide mb-3">Recent Score</h3>
                  <div className="space-y-1">
                    {recentScore !== null ? (
                      <>
                        <div className="text-3xl font-bold text-white">{recentScore.toFixed(1)}</div>
                        <div className="text-sm text-neutral-400">/100</div>
                        <div className="text-xs text-neutral-600 mt-2">
                          {sessions[0].drill?.name || 'Latest drill'}
                        </div>
                      </>
                    ) : (
                      <div className="text-sm text-neutral-400">No scores yet</div>
                    )}
                  </div>
                </div>
              </div>

              {/* Main Content - Practice Sessions & Rounds */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Practice Sessions Card */}
                <div className="bg-neutral-900 rounded-xl border border-neutral-800 shadow-xl overflow-hidden">
                  <div className="p-4 border-b border-neutral-800 flex items-center justify-between">
                    <h2 className="text-base font-semibold text-white">Recent Practice Sessions</h2>
                    <Link
                      href="/sessions"
                      className="text-sm text-blue-400 hover:text-blue-300 hover:scale-105 font-medium transition-all duration-200"
                    >
                      View All →
                    </Link>
                  </div>

                  <div className="p-4">
                    {sessions.length === 0 ? (
                      <div className="text-center py-8">
                        <p className="text-neutral-400 text-sm">No sessions found.</p>
                        <p className="text-xs text-neutral-600 mt-2">
                          Click "Start Training" to begin a guided practice session
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {sessions.slice(0, 5).map((session) => {
                          const envJson = session.envJson || {};
                          const fileName = envJson.source_file || '';
                          const sessionTime = format(new Date(session.date), "MMM d, yyyy");
                          const sessionId = session.id.slice(-6);

                          return (
                            <Link
                              key={session.id}
                              href={`/sessions/${session.id}`}
                              className="block p-3 border border-neutral-700 rounded-xl hover:border-blue-500/50 hover:bg-neutral-800 hover:scale-[1.01] hover:shadow-lg transition-all duration-200"
                            >
                              <div className="flex justify-between items-start">
                                <div className="flex-1 min-w-0">
                                  <h3 className="text-sm font-medium text-white truncate mb-1">
                                    {session.drill?.name || "Practice Session"}
                                  </h3>
                                  <p className="text-xs text-neutral-400">
                                    {sessionTime} • {session._count.shots} shots
                                  </p>
                                </div>
                                <div className="flex items-center gap-2 ml-3 flex-shrink-0">
                                  {session.scores[0] ? (
                                    <div className="text-right">
                                      <div className="text-lg font-bold text-emerald-400">
                                        {session.scores[0].normalizedScore.toFixed(1)}
                                      </div>
                                      <div className="text-xs text-neutral-600">/100</div>
                                    </div>
                                  ) : (
                                    <ScoreButton sessionId={session.id} />
                                  )}
                                  <DeleteButton
                                    itemId={session.id}
                                    itemType="session"
                                    itemName={`${session.drill?.name || "Practice Session"}`}
                                  />
                                </div>
                              </div>
                            </Link>
                          );
                        })}
                        {sessions.length > 5 && (
                          <div className="text-center pt-2">
                            <Link
                              href="/sessions"
                              className="text-sm text-neutral-400 hover:text-neutral-200 transition-colors"
                            >
                              Show More ({sessions.length - 5} more) ↓
                            </Link>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Rounds Card */}
                <div className="bg-neutral-900 rounded-xl border border-neutral-800 shadow-xl overflow-hidden">
                  <div className="p-4 border-b border-neutral-800 flex items-center justify-between">
                    <h2 className="text-base font-semibold text-white">Recent Rounds</h2>
                    <Link
                      href="/rounds"
                      className="text-sm text-blue-400 hover:text-blue-300 hover:scale-105 font-medium transition-all duration-200"
                    >
                      View All →
                    </Link>
                  </div>

                  <div className="p-4">
                    {rounds.length === 0 ? (
                      <div className="text-center py-8">
                        <p className="text-neutral-400 text-sm">No rounds found.</p>
                        <p className="text-xs text-neutral-600 mt-2">
                          Upload a round CSV to track your course performance
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {rounds.slice(0, 5).map((round) => {
                          const roundDate = format(new Date(round.date), "MMM d, yyyy");
                          const scoreText = round.stats.totalScore !== null
                            ? `${round.stats.totalScore.toFixed(1)} (${round.stats.scoreRelativeToPar! > 0 ? '+' : ''}${round.stats.scoreRelativeToPar!.toFixed(1)})`
                            : 'No score';
                          
                          const firCount = round.holes.filter(h => h.fir === true).length;
                          const girCount = round.holes.filter(h => h.gir === true).length;
                          const firPct = ((firCount / 14) * 100).toFixed(1);
                          const girPct = ((girCount / 18) * 100).toFixed(1);

                          return (
                            <Link
                              key={round.id}
                              href={`/rounds/${round.id}`}
                              className="block p-3 border border-neutral-700 rounded-xl hover:border-blue-500/50 hover:bg-neutral-800 hover:scale-[1.01] hover:shadow-lg transition-all duration-200"
                            >
                              <div className="flex justify-between items-start">
                                <div className="flex-1 min-w-0">
                                  <h3 className="text-sm font-medium text-white truncate mb-1">
                                    {round.course || 'Unknown Course'}
                                  </h3>
                                  <p className="text-xs text-neutral-400 mb-1">
                                    {roundDate} • {round.stats.holesPlayed} holes • {scoreText}
                                  </p>
                                  <p className="text-xs text-neutral-600">
                                    {firPct}% FIR • {girPct}% GIR
                                  </p>
                                </div>
                                <div className="ml-3 flex-shrink-0">
                                  <DeleteButton
                                    itemId={round.id}
                                    itemType="round"
                                    itemName={round.course || 'Round'}
                                  />
                                </div>
                              </div>
                            </Link>
                          );
                        })}
                        {rounds.length > 5 && (
                          <div className="text-center pt-2">
                            <Link
                              href="/rounds"
                              className="text-sm text-neutral-400 hover:text-neutral-200 transition-colors"
                            >
                              Show More ({rounds.length - 5} more) ↓
                            </Link>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}

function DrillInstructions({
  drill,
  onBack,
  onFileUpload
}: {
  drill: DrillDefinition;
  onBack: () => void;
  onFileUpload: (file: File) => void;
}) {
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const files = e.dataTransfer.files;
    if (files.length > 0) {
      const file = files[0];
      if (file.name.endsWith('.csv')) {
        onFileUpload(file);
      } else {
        alert('Please drop a CSV file');
      }
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onFileUpload(file);
    }
  };

  const getShotInstructions = () => {
    const { distances_yd, shots_per_distance, upload_criteria } = drill;

    // Handle flexible/unstructured drills (e.g., DRILL-000)
    if (upload_criteria?.mapping_type === 'flexible_clusters') {
      return ['Upload any practice session - targets will be automatically created from your shots'];
    }

    // Handle structured drills
    if (!Array.isArray(distances_yd) || distances_yd.length === 0) {
      return ['Upload your practice session'];
    }

    if (upload_criteria?.mapping_type === 'sequential_distances' && shots_per_distance) {
      return distances_yd.map((distance, i) => {
        const startShot = i * shots_per_distance + 1;
        const endShot = (i + 1) * shots_per_distance;
        return `${startShot}-${endShot}: ${shots_per_distance} shots at ${distance}yd`;
      });
    } else if (upload_criteria?.mapping_type === 'club_to_target' && upload_criteria.club_to_target) {
      return Object.entries(upload_criteria.club_to_target).map(([club, distance]) => {
        const shotCount = upload_criteria.shots_per_club || shots_per_distance || 0;
        return `${club}: ${shotCount} shots at ${distance}yd`;
      });
    }

    return distances_yd.map(distance => `${shots_per_distance || '?'} shots at ${distance}yd`);
  };

  return (
    <div className="bg-neutral-900 rounded-2xl border border-neutral-800 p-6 mb-6 shadow-xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-semibold text-white">
            {drill.name}
          </h2>
          <p className="text-neutral-300 mt-1 text-sm">{drill.description}</p>
        </div>
        <button
          onClick={onBack}
          className="px-3 py-1.5 text-sm text-neutral-300 hover:text-white border border-neutral-700 rounded-xl hover:bg-neutral-800 hover:scale-105 transition-all duration-200"
        >
          ← Back
        </button>
      </div>

      <div className="mb-8">
        <h3 className="text-base font-medium text-neutral-200 mb-3">Drill Instructions:</h3>
        <div className="bg-neutral-800 border border-neutral-700 rounded-xl p-4">
          <ul className="space-y-2">
            {getShotInstructions().map((instruction, i) => (
              <li key={i} className="flex items-start">
                <span className="text-blue-400 mr-2">•</span>
                <span className="text-neutral-200">{instruction}</span>
              </li>
            ))}
          </ul>
          {Array.isArray(drill.distances_yd) && drill.distances_yd.length > 0 && drill.shots_per_distance && (
            <p className="text-neutral-300 mt-3 font-medium text-sm">
              Total: {(drill.distances_yd?.length || 0) * drill.shots_per_distance} shots
            </p>
          )}
        </div>
      </div>

      <div className="mb-6">
        <h3 className="text-base font-medium text-neutral-200 mb-3">Upload your FSX practice session:</h3>

        <div
          className={`border-2 border-dashed rounded-xl p-8 text-center transition-all duration-200 ${
            isDragging
              ? 'border-blue-500 bg-neutral-800 scale-[1.02]'
              : 'border-neutral-700 hover:border-neutral-600 hover:bg-neutral-800/50'
          }`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <input
            type="file"
            accept=".csv"
            onChange={handleFileSelect}
            className="hidden"
            id="training-upload"
          />
          <label htmlFor="training-upload" className="cursor-pointer">
            <div className="text-neutral-400 mb-3 text-sm">
              {isDragging ? 'Drop your CSV file here' : 'Drop FSX CSV here or click to browse'}
            </div>
            <p className="text-xs text-neutral-600">
              Your session will be automatically analyzed and scored
            </p>
          </label>
        </div>
      </div>
    </div>
  );
}

function getMostUsedClub(sessions: Session[]): string | null {
  const clubCounts: Record<string, number> = {};
  
  sessions.forEach(session => {
    const envJson = session.envJson || {};
    const club = envJson.club;
    if (club) {
      clubCounts[club] = (clubCounts[club] || 0) + session._count.shots;
    }
  });

  if (Object.keys(clubCounts).length === 0) return null;

  return Object.entries(clubCounts).reduce((a, b) => 
    clubCounts[a[0]] > clubCounts[b[0]] ? a : b
  )[0];
}
