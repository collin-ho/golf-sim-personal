'use client';

import Link from "next/link";
import { useState, useEffect } from "react";
import { format, formatDistanceToNow } from "date-fns";
import { Sidebar } from "@/components/Sidebar";
import { ScoreButton } from "@/components/ScoreButton";
import { DeleteButton } from "@/components/DeleteButton";

type DrillDefinition = {
  id: string;
  name: string;
  description: string;
  distances_yd: number[];
  shots_per_distance: number;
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

export default function HomePage() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [rounds, setRounds] = useState<Round[]>([]);
  const [drills, setDrills] = useState<DrillDefinition[]>([]);
  const [trainingStep, setTrainingStep] = useState<TrainingStep>('home');
  const [selectedDrill, setSelectedDrill] = useState<DrillDefinition | null>(null);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);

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

  const handleFileUpload = (file: File) => {
    const url = `/upload?drillId=${selectedDrill!.id}`;
    window.location.href = url;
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
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="text-2xl mb-4">⏳</div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="min-h-screen bg-gray-50">
        {/* Top Navigation Bar */}
        <div className="bg-white shadow-sm sticky top-0 z-30">
          <div className="max-w-7xl mx-auto px-4 py-4">
            <div className="flex items-center justify-between">
              {/* Left: Hamburger Menu */}
              <button
                onClick={() => setSidebarOpen(true)}
                className="text-gray-700 hover:text-gray-900 p-2 -ml-2"
                aria-label="Open menu"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>

              {/* Center: App Title */}
              <h1 className="text-xl font-bold text-gray-900">
                FSX Practice App
              </h1>

              {/* Right: Action Buttons */}
              <div className="flex gap-2">
                <button
                  onClick={handleStartTraining}
                  className="px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600 font-medium text-sm"
                >
                  Train
                </button>
                <Link
                  href="/upload"
                  className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 font-medium text-sm"
                >
                  + Upload
                </Link>
              </div>
            </div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 py-6">
          {/* Training Flow */}
          {trainingStep === 'drill-select' && (
            <div className="bg-white rounded-lg shadow p-6 mb-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold text-gray-900">
                  Choose a Drill to Practice
                </h2>
                <button
                  onClick={handleBackToHome}
                  className="px-3 py-1 text-sm text-gray-600 hover:text-gray-900 border rounded"
                >
                  ← Back
                </button>
              </div>

              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {drills.map(drill => {
                  const totalShots = drill.distances_yd.length * drill.shots_per_distance;
                  const distancesText = drill.distances_yd.join(', ') + 'yd';

                  return (
                    <div
                      key={drill.id}
                      onClick={() => handleDrillSelect(drill)}
                      className="p-4 border border-gray-200 rounded-lg hover:border-green-400 hover:bg-green-50 cursor-pointer transition-colors"
                    >
                      <h3 className="font-semibold text-lg text-gray-900 mb-2">
                        {drill.name}
                      </h3>
                      <p className="text-sm text-gray-600 mb-3">
                        {drill.description}
                      </p>
                      <div className="text-xs text-gray-500 space-y-1">
                        <div>{totalShots} shots across {drill.distances_yd.length} distances</div>
                        <div>{distancesText}</div>
                      </div>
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
              {/* Quick Stats Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                {/* Practice Stats */}
                <div className="bg-white rounded-lg shadow p-4 border-t-4 border-green-500">
                  <h3 className="text-sm font-medium text-gray-600 mb-2">Practice Stats</h3>
                  <div className="space-y-1">
                    <div className="text-2xl font-bold text-gray-900">{practiceStats.totalSessions}</div>
                    <div className="text-xs text-gray-500">Sessions</div>
                    {practiceStats.lastSession && (
                      <div className="text-xs text-gray-600 mt-2">
                        Last: {formatDistanceToNow(new Date(practiceStats.lastSession), { addSuffix: true })}
                      </div>
                    )}
                    <div className="text-xs text-gray-600 mt-1">
                      {practiceStats.totalBallsHit} balls hit
                    </div>
                    {practiceStats.mostUsedClub && (
                      <div className="text-xs text-gray-600">
                        Most used: {practiceStats.mostUsedClub}
                      </div>
                    )}
                  </div>
                </div>

                {/* Rounds Stats */}
                <div className="bg-white rounded-lg shadow p-4 border-t-4 border-blue-500">
                  <h3 className="text-sm font-medium text-gray-600 mb-2">Rounds Stats</h3>
                  <div className="space-y-1">
                    <div className="text-2xl font-bold text-gray-900">{roundsStats.totalRounds}</div>
                    <div className="text-xs text-gray-500">Rounds</div>
                    {roundsStats.lastRound && (
                      <div className="text-xs text-gray-600 mt-2">
                        Last: {formatDistanceToNow(new Date(roundsStats.lastRound), { addSuffix: true })}
                      </div>
                    )}
                  </div>
                </div>

                {/* Recent Score */}
                <div className="bg-white rounded-lg shadow p-4 border-t-4 border-purple-500">
                  <h3 className="text-sm font-medium text-gray-600 mb-2">Recent Score</h3>
                  <div className="space-y-1">
                    {recentScore !== null ? (
                      <>
                        <div className="text-2xl font-bold text-gray-900">{recentScore.toFixed(1)}</div>
                        <div className="text-xs text-gray-500">/100</div>
                        <div className="text-xs text-gray-600 mt-2">
                          {sessions[0].drill?.name || 'Latest drill'}
                        </div>
                      </>
                    ) : (
                      <div className="text-sm text-gray-500">No scores yet</div>
                    )}
                  </div>
                </div>
              </div>

              {/* Main Content - Practice Sessions & Rounds */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Practice Sessions Card */}
                <div className="bg-white rounded-lg shadow">
                  <div className="p-4 border-b border-gray-200 flex items-center justify-between">
                    <h2 className="text-lg font-bold text-gray-900">Recent Practice Sessions</h2>
                    <Link
                      href="/sessions"
                      className="text-sm text-blue-600 hover:text-blue-700 font-medium"
                    >
                      View All →
                    </Link>
                  </div>

                  <div className="p-4">
                    {sessions.length === 0 ? (
                      <div className="text-center py-8">
                        <p className="text-gray-500 text-sm">No sessions found.</p>
                        <p className="text-xs text-gray-400 mt-2">
                          Click "Train" to start a guided practice session
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {sessions.slice(0, 5).map((session) => {
                          const envJson = session.envJson || {};
                          const fileName = envJson.source_file || '';
                          const sessionTime = format(new Date(session.date), "MMM d, yyyy");
                          const sessionId = session.id.slice(-6);

                          return (
                            <Link
                              key={session.id}
                              href={`/sessions/${session.id}`}
                              className="block p-3 border border-gray-200 rounded-lg hover:border-green-500 hover:shadow-sm transition"
                            >
                              <div className="flex justify-between items-start">
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2 mb-1">
                                    <h3 className="text-sm font-semibold text-gray-900 truncate">
                                      ⛳ {session.drill?.name || "Practice Session"}
                                    </h3>
                                  </div>
                                  <p className="text-xs text-gray-600">
                                    {sessionTime} • {session._count.shots} shots
                                  </p>
                                </div>
                                <div className="flex items-center gap-2 ml-3 flex-shrink-0">
                                  {session.scores[0] ? (
                                    <div className="text-right">
                                      <div className="text-lg font-bold text-green-600">
                                        {session.scores[0].normalizedScore.toFixed(1)}
                                      </div>
                                      <div className="text-xs text-gray-500">/100</div>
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
                              className="text-sm text-gray-600 hover:text-gray-900"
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
                <div className="bg-white rounded-lg shadow">
                  <div className="p-4 border-b border-gray-200 flex items-center justify-between">
                    <h2 className="text-lg font-bold text-gray-900">Recent Rounds</h2>
                    <Link
                      href="/rounds"
                      className="text-sm text-blue-600 hover:text-blue-700 font-medium"
                    >
                      View All →
                    </Link>
                  </div>

                  <div className="p-4">
                    {rounds.length === 0 ? (
                      <div className="text-center py-8">
                        <p className="text-gray-500 text-sm">No rounds found.</p>
                        <p className="text-xs text-gray-400 mt-2">
                          Upload a round CSV to track your course performance
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-3">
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
                              className="block p-3 border border-gray-200 rounded-lg hover:border-blue-500 hover:shadow-sm transition"
                            >
                              <div className="flex justify-between items-start">
                                <div className="flex-1 min-w-0">
                                  <h3 className="text-sm font-semibold text-gray-900 truncate mb-1">
                                    🏌️ {round.course || 'Unknown Course'}
                                  </h3>
                                  <p className="text-xs text-gray-600 mb-1">
                                    {roundDate} • {round.stats.holesPlayed} holes • {scoreText}
                                  </p>
                                  <p className="text-xs text-gray-500">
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
                              className="text-sm text-gray-600 hover:text-gray-900"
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

    if (upload_criteria?.mapping_type === 'sequential_distances') {
      return distances_yd.map((distance, i) => {
        const startShot = i * shots_per_distance + 1;
        const endShot = (i + 1) * shots_per_distance;
        return `${startShot}-${endShot}: ${shots_per_distance} shots at ${distance}yd`;
      });
    } else if (upload_criteria?.mapping_type === 'club_to_target' && upload_criteria.club_to_target) {
      return Object.entries(upload_criteria.club_to_target).map(([club, distance]) => {
        const shotCount = upload_criteria.shots_per_club || drill.shots_per_distance;
        return `${club}: ${shotCount} shots at ${distance}yd`;
      });
    }

    return distances_yd.map(distance => `${shots_per_distance} shots at ${distance}yd`);
  };

  return (
    <div className="bg-white rounded-lg shadow p-6 mb-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">
            Great! You selected {drill.name}
          </h2>
          <p className="text-gray-600 mt-1">{drill.description}</p>
        </div>
        <button
          onClick={onBack}
          className="px-3 py-1 text-sm text-gray-600 hover:text-gray-900 border rounded"
        >
          ← Back
        </button>
      </div>

      <div className="mb-8">
        <h3 className="text-lg font-semibold mb-4">What you need to do:</h3>
        <div className="bg-green-50 border border-green-200 rounded-lg p-4">
          <ul className="space-y-2">
            {getShotInstructions().map((instruction, i) => (
              <li key={i} className="flex items-start">
                <span className="text-green-600 mr-2">•</span>
                <span className="text-green-800">{instruction}</span>
              </li>
            ))}
          </ul>
          <p className="text-green-800 mt-3 font-medium">
            Total: {drill.distances_yd.length * drill.shots_per_distance} shots
          </p>
        </div>
      </div>

      <div className="mb-6">
        <h3 className="text-lg font-semibold mb-4">Upload your FSX practice session:</h3>

        <div
          className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
            isDragging
              ? 'border-green-500 bg-green-50'
              : 'border-gray-300 hover:border-green-400'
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
            <div className="text-3xl mb-4">📄</div>
            <p className="text-lg font-medium mb-2">
              {isDragging ? 'Drop your CSV file here' : 'Drop FSX CSV here or click to browse'}
            </p>
            <p className="text-sm text-gray-500">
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
