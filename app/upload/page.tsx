'use client';

import { useState, useEffect } from 'react';
import { parse } from 'csv-parse/sync';
import { mapPracticeRow, coerceTypes } from '@/lib/csv/column-mapper';
import { zPracticeShot } from '@/schemas/zod/practice';
import { Sidebar } from '@/components/Sidebar';
import { Upload, FileText } from 'lucide-react';

type DrillDefinition = {
  id: string;
  name: string;
  description?: string;
  rulesJson?: any;
  distances_yd?: number[] | null;
  shots_per_distance?: number | null;
  upload_criteria?: {
    mapping_type?: string;
    expected_clubs?: string[];
    club_to_target?: Record<string, number>;
    total_shots?: number;
    shots_per_club?: number;
    allow_partial?: boolean;
    required_fields?: string[];
  };
};

type ParsedShot = {
  shot_number: number;
  club: string;
  carry_yd: number;
  offline_yd: number;
  total_spin_rpm?: number | null;
  ball_speed_mph?: number | null;
  launch_deg?: number | null;
  smash?: number | null;
  raw: any;
  selected: boolean;
  warnings: string[];
};

type ClubGroup = {
  club: string;
  shots: ParsedShot[];
  suggestedTarget?: number;
  mappedTarget?: number;
};

type WizardStep = 'upload' | 'preview' | 'drill-select' | 'mapping' | 'confirm' | 'saving';
type CSVType = 'practice' | 'round';

export default function UploadWizardPage() {
  const [step, setStep] = useState<WizardStep>('upload');
  const [csvType, setCsvType] = useState<CSVType | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [parsedShots, setParsedShots] = useState<ParsedShot[]>([]);
  const [rawRoundData, setRawRoundData] = useState<any[]>([]); // For round CSVs
  const [selectedDrill, setSelectedDrill] = useState<DrillDefinition | null>(null);
  const [clubGroups, setClubGroups] = useState<ClubGroup[]>([]);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [validationWarnings, setValidationWarnings] = useState<string[]>([]);

  // Removed global drag/drop prevention - was interfering with drop zone
  // The drop zone component handles its own drag/drop events

  // Check for pre-selected drill from URL parameters
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const drillId = urlParams.get('drillId');

    if (drillId) {
      // Fetch drill details and set as selected
      fetch(`/api/drills/${drillId}`)
        .then(res => res.json())
        .then((drill: DrillDefinition) => {
          setSelectedDrill(drill);
        })
        .catch(error => {
          console.error('❌ Failed to load pre-selected drill:', error);
        });
    }
  }, []);

  // Check for pending file from homepage drop
  useEffect(() => {
    const pendingFile = sessionStorage.getItem('pendingUploadFile');
    if (pendingFile && selectedDrill) {
      try {
        const fileData = JSON.parse(pendingFile);
        
        // Clear it immediately to avoid reprocessing
        sessionStorage.removeItem('pendingUploadFile');
        
        // Recreate File object from stored data
        const blob = new Blob([fileData.data], { type: 'text/csv' });
        const file = new File([blob], fileData.name, { type: 'text/csv' });
        
        // Trigger file input change programmatically
        const input = document.getElementById('csv-upload') as HTMLInputElement;
        if (input) {
          const dataTransfer = new DataTransfer();
          dataTransfer.items.add(file);
          input.files = dataTransfer.files;
          
          const event = new Event('change', { bubbles: true });
          input.dispatchEvent(event);
        }
      } catch (error) {
        console.error('Failed to process pending file:', error);
        sessionStorage.removeItem('pendingUploadFile');
      }
    }
  }, [selectedDrill]);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    // Clear previous errors
    setValidationErrors([]);
    setValidationWarnings([]);
    setFile(selectedFile);
    
    try {
      const text = await selectedFile.text();
      
      const rows = parse(text, {
        columns: true,
        skip_empty_lines: true,
        trim: true,
      });

      // Auto-detect CSV type based on headers
      const headers = Object.keys(rows[0]);
      
      const detectedType: CSVType = (headers.includes('hole') && headers.includes('result')) 
        ? 'round' 
        : 'practice';
      
      setCsvType(detectedType);

      // Handle round CSV - skip straight to confirm
      if (detectedType === 'round') {
        setRawRoundData(rows);
        setStep('confirm');
        return;
      }

      // Handle practice CSV - existing flow
      // Map and parse shots
      const shots: ParsedShot[] = [];
      const errors: string[] = [];
      
      for (let i = 0; i < rows.length; i++) {
        try {
          const mapped = mapPracticeRow(rows[i]);
          const coerced = coerceTypes(mapped);
          const validated = zPracticeShot.parse(coerced);
          
          const warnings: string[] = [];
          
          // Check for low spin (potential thin/fat contact)
          if (validated.total_spin_rpm && validated.total_spin_rpm < 5000) {
            warnings.push('Low spin (<5000 rpm) - possible thin contact');
          }
          
          // Check for extreme launch
          if (validated.launch_deg && (validated.launch_deg < 18 || validated.launch_deg > 42)) {
            warnings.push('Extreme launch angle - possible mishit');
          }
          
          shots.push({
            shot_number: validated.shot_number,
            club: validated.club,
            carry_yd: validated.carry_yd,
            offline_yd: validated.offline_yd,
            total_spin_rpm: validated.total_spin_rpm,
            ball_speed_mph: validated.ball_speed_mph,
            launch_deg: validated.launch_deg,
            smash: validated.smash,
            raw: validated,
            selected: true,
            warnings,
          });
        } catch (err) {
          errors.push(`Row ${i + 1}: ${err instanceof Error ? err.message : 'Parse error'}`);
        }
      }

      if (errors.length > 0) {
        setValidationErrors(errors);
        return;
      }

      setParsedShots(shots);

      // If drill is pre-selected, skip to appropriate step
      if (selectedDrill) {
        // Auto-detect club groups and validate
        const groups = detectClubGroups(shots, selectedDrill);
        setClubGroups(groups);
        validateAgainstDrill(shots, selectedDrill);

        // Skip drill selection and go directly to confirm for drills that don't need manual mapping
        if (selectedDrill.upload_criteria?.mapping_type === 'sequential_distances' ||
            selectedDrill.upload_criteria?.mapping_type === 'flexible_clusters') {
          setStep('confirm');
        } else {
          setStep('mapping');
        }
      } else {
        setStep('preview');
      }
    } catch (err) {
      setValidationErrors([`Failed to parse CSV: ${err instanceof Error ? err.message : 'Unknown error'}`]);
    }
  };

  const handleDrillSelect = async (drillId: string) => {
    // Fetch drill definition
    const res = await fetch(`/api/drills/${drillId}`);
    const drill: DrillDefinition = await res.json();
    
    // API already merges rulesJson with null filtering, no need to merge again
    setSelectedDrill(drill);
    
    // Auto-detect club groups
    const groups = detectClubGroups(parsedShots, drill);
    setClubGroups(groups);
    
    // Validate against drill expectations
    validateAgainstDrill(parsedShots, drill);

    // Skip mapping step for sequential_distances and flexible_clusters drills
    if (drill.upload_criteria?.mapping_type === 'sequential_distances' ||
        drill.upload_criteria?.mapping_type === 'flexible_clusters') {
      setStep('confirm');
    } else {
      setStep('mapping');
    }
  };

  const detectClubGroups = (shots: ParsedShot[], drill: DrillDefinition): ClubGroup[] => {
    const clubMap = new Map<string, ParsedShot[]>();
    
    shots.forEach(shot => {
      if (!clubMap.has(shot.club)) {
        clubMap.set(shot.club, []);
      }
      clubMap.get(shot.club)!.push(shot);
    });

    const groups: ClubGroup[] = [];
    clubMap.forEach((clubShots, club) => {
      const suggestedTarget = drill.upload_criteria?.club_to_target?.[club];
      groups.push({
        club,
        shots: clubShots,
        suggestedTarget,
        mappedTarget: suggestedTarget, // Auto-map if drill has club_to_target
      });
    });

    return groups;
  };

  const validateAgainstDrill = (shots: ParsedShot[], drill: DrillDefinition) => {
    const warnings: string[] = [];
    const selectedShots = shots.filter(s => s.selected);
    
    // Check total count
    if (drill.upload_criteria) {
      const { total_shots, expected_clubs, shots_per_club } = drill.upload_criteria;
      
      if (total_shots && selectedShots.length !== total_shots) {
        warnings.push(`Expected ${total_shots} shots, found ${selectedShots.length}`);
      }
      
      // Check clubs
      if (expected_clubs) {
        const foundClubs = new Set(selectedShots.map(s => s.club));
        const missingClubs = expected_clubs.filter(c => !foundClubs.has(c));
        const unexpectedClubs = Array.from(foundClubs).filter(c => !expected_clubs.includes(c));
        
        if (missingClubs.length > 0) {
          warnings.push(`Missing clubs: ${missingClubs.join(', ')}`);
        }
        if (unexpectedClubs.length > 0) {
          warnings.push(`Unexpected clubs: ${unexpectedClubs.join(', ')}`);
        }
        
        // Check shots per club
        if (shots_per_club) {
          foundClubs.forEach(club => {
            const count = selectedShots.filter(s => s.club === club).length;
            if (count !== shots_per_club) {
              warnings.push(`${club}: expected ${shots_per_club} shots, found ${count}`);
            }
          });
        }
      }
    }
    
    setValidationWarnings(warnings);
  };

  return (
    <>
      <Sidebar />
      <div className="min-h-screen bg-neutral-950 p-8">
        <div className="max-w-6xl mx-auto">
          <div className="mb-6">
          <a href="/" className="px-4 py-2 bg-neutral-800 text-neutral-200 rounded-lg hover:bg-neutral-700 transition-colors font-medium text-sm">← Dashboard</a>
        </div>
        <h1 className="text-2xl font-bold text-white mb-2">
          {csvType === 'round' ? 'Upload Round' : csvType === 'practice' ? (selectedDrill ? `Upload ${selectedDrill.name}` : 'Upload Practice Session') : 'Upload CSV'}
        </h1>
        <p className="text-neutral-400 mb-8">
          {csvType === 'round' ? 'Import round CSV with hole-by-hole stats' : csvType === 'practice' ? (selectedDrill ? `Upload your FSX CSV for ${selectedDrill.name} - shots will be automatically mapped` : 'Import FSX practice CSV and map to drill targets') : 'Drag and drop your FSX CSV file'}
        </p>

        {/* Progress Steps */}
        <div className="flex items-center gap-2 mb-8">
          <StepIndicator 
            label="Upload" 
            active={step === 'upload'} 
            complete={step !== 'upload'}
            onClick={() => setStep('upload')}
            clickable={step !== 'upload'}
          />
          {csvType === 'practice' && (
            <>
              <div className="flex-1 h-0.5 bg-neutral-800" />
              <StepIndicator
                label="Preview"
                active={step === 'preview'}
                complete={(selectedDrill ? ['mapping', 'confirm', 'saving'] : ['drill-select', 'mapping', 'confirm', 'saving']).includes(step)}
                onClick={() => parsedShots.length > 0 && setStep('preview')}
                clickable={parsedShots.length > 0 && step !== 'preview'}
              />
              <div className="flex-1 h-0.5 bg-neutral-800" />
              {!selectedDrill && (
                <>
                  <StepIndicator
                    label="Select Drill"
                    active={step === 'drill-select'}
                    complete={['mapping', 'confirm', 'saving'].includes(step)}
                    onClick={() => parsedShots.length > 0 && setStep('drill-select')}
                    clickable={parsedShots.length > 0 && step !== 'drill-select'}
                  />
                  <div className="flex-1 h-0.5 bg-neutral-800" />
                </>
              )}
              {selectedDrill?.upload_criteria?.mapping_type !== 'sequential_distances' &&
               selectedDrill?.upload_criteria?.mapping_type !== 'flexible_clusters' && (
                <>
                  <StepIndicator
                    label="Map Shots"
                    active={step === 'mapping'}
                    complete={['confirm', 'saving'].includes(step)}
                    onClick={() => selectedDrill && setStep('mapping')}
                    clickable={selectedDrill !== null && step !== 'mapping'}
                  />
                  <div className="flex-1 h-0.5 bg-neutral-800" />
                </>
              )}
            </>
          )}
          <div className="flex-1 h-0.5 bg-neutral-700" />
          <StepIndicator 
            label="Confirm" 
            active={step === 'confirm'} 
            complete={step === 'saving'}
            onClick={() => {
              if (csvType === 'round' && rawRoundData.length > 0) setStep('confirm');
              if (csvType === 'practice' && selectedDrill && clubGroups.length > 0) setStep('confirm');
            }}
            clickable={(csvType === 'round' && rawRoundData.length > 0 && step !== 'confirm') || (csvType === 'practice' && selectedDrill !== null && clubGroups.length > 0 && step !== 'confirm')}
          />
        </div>

        {/* Step Content */}
        {step === 'upload' && (
          <UploadStep onFileSelect={handleFileSelect} errors={validationErrors} />
        )}

        {step === 'preview' && (
          <PreviewStep 
            shots={parsedShots} 
            onToggleShot={(idx) => {
              const updated = [...parsedShots];
              updated[idx].selected = !updated[idx].selected;
              setParsedShots(updated);
            }}
            onNext={() => setStep('drill-select')}
            onBack={() => setStep('upload')}
          />
        )}

        {step === 'drill-select' && (
          <DrillSelectStep 
            onSelectDrill={handleDrillSelect}
            onBack={() => setStep('preview')}
          />
        )}

        {step === 'mapping' && selectedDrill && (
          <MappingStep
            clubGroups={clubGroups}
            drill={selectedDrill}
            warnings={validationWarnings}
            onUpdateMapping={(groups) => setClubGroups(groups)}
            onNext={() => setStep('confirm')}
            onBack={() => setStep('drill-select')}
          />
        )}

        {step === 'confirm' && csvType === 'round' && (
          <RoundConfirmStep
            file={file!}
            roundData={rawRoundData}
            onSave={async (notes) => {
              setStep('saving');
              try {
                const res = await fetch('/api/rounds/upload', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    fileName: file!.name,
                    shots: rawRoundData,
                    notes,
                  }),
                });

                const result = await res.json();
                
                if (!res.ok) {
                  throw new Error(result.error || 'Upload failed');
                }

                alert(`✅ Round uploaded!\n\nCourse: ${result.course || 'Unknown'}\nHoles: ${result.holes}\nShots: ${result.shots}\n\nRedirecting...`);
                window.location.href = `/rounds/${result.roundId}`;
              } catch (error) {
                alert(`Upload failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
                setStep('confirm');
              }
            }}
            onBack={() => {
              setStep('upload');
              setRawRoundData([]);
              setCsvType(null);
            }}
          />
        )}

        {step === 'confirm' && csvType === 'practice' && selectedDrill && (
          <ConfirmStep
            file={file!}
            shots={parsedShots.filter(s => s.selected)}
            drill={selectedDrill}
            clubGroups={clubGroups}
            onSave={async (notes) => {
              setStep('saving');
              try {
                // Prepare target mappings
                const targetMappings = clubGroups
                  .filter(g => g.mappedTarget !== undefined)
                  .map(g => ({
                    club: g.club,
                    targetYd: g.mappedTarget!,
                    shotNumbers: g.shots.filter(s => s.selected).map(s => s.shot_number),
                  }));
                
                const res = await fetch('/api/upload', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    drillId: selectedDrill.id,
                    fileName: file!.name,
                    shots: parsedShots.filter(s => s.selected).map(s => s.raw),
                    targetMappings,
                    notes,
                  }),
                });

                const result = await res.json();
                
                if (!res.ok) {
                  throw new Error(result.error || 'Upload failed');
                }

                if (!result.sessionId) {
                  throw new Error('No session ID returned from server');
                }

                // Show success message with score (v0.8.3 auto-scoring)
                if (result.scored) {
                  alert(`✅ Session created and scored!\n\nScore: ${result.normalizedScore}/100\nPoints: ${result.totalPoints.toFixed(1)}\n\nRedirecting to session...`);
                } else if (result.warning) {
                  alert(`⚠️  ${result.warning}\n\nSession ID: ${result.sessionId}\n\nYou can view the session now and run manual scoring later.`);
                }

                // Redirect to session detail page
                window.location.href = `/sessions/${result.sessionId}`;
              } catch (error) {
                alert(`Upload failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
                setStep('confirm');
              }
            }}
            onBack={() => (selectedDrill?.upload_criteria?.mapping_type === 'sequential_distances' ||
                           selectedDrill?.upload_criteria?.mapping_type === 'flexible_clusters')
                         ? setStep('drill-select') : setStep('mapping')}
          />
        )}

        {step === 'saving' && (
          <div className="bg-neutral-900 rounded-lg border border-neutral-800 p-12 text-center">
            <div className="mb-4 text-neutral-400">Saving...</div>
            <h2 className="text-xl font-semibold mb-2">Saving Session...</h2>
            <p className="text-neutral-300">Creating session and importing shots</p>
          </div>
        )}
        </div>
      </div>
    </>
  );
}

function StepIndicator({ 
  label, 
  active, 
  complete, 
  onClick, 
  clickable 
}: { 
  label: string; 
  active: boolean; 
  complete: boolean;
  onClick?: () => void;
  clickable?: boolean;
}) {
  return (
    <div 
      className={`flex flex-col items-center gap-1 ${clickable ? 'cursor-pointer hover:opacity-75' : ''}`}
      onClick={clickable ? onClick : undefined}
    >
      <div className={`
        w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-colors
        ${complete ? 'bg-emerald-600 text-white' : active ? 'bg-blue-600 text-white' : 'bg-neutral-700 text-neutral-300'}
        ${clickable ? 'hover:ring-2 hover:ring-blue-300' : ''}
      `}>
        {complete ? '✓' : ''}
      </div>
      <span className={`text-xs whitespace-nowrap ${active ? 'font-medium text-neutral-200' : 'text-neutral-600'}`}>{label}</span>
    </div>
  );
}

function UploadStep({ onFileSelect, errors }: { onFileSelect: (e: React.ChangeEvent<HTMLInputElement>) => void; errors: string[] }) {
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
        const input = document.getElementById('csv-upload') as HTMLInputElement;
        if (input) {
          const dataTransfer = new DataTransfer();
          dataTransfer.items.add(file);
          input.files = dataTransfer.files;
          
          const syntheticEvent = {
            target: input,
            currentTarget: input,
          } as React.ChangeEvent<HTMLInputElement>;
          
          onFileSelect(syntheticEvent);
        }
      } else {
        alert('Please drop a CSV file');
      }
    }
  };

  return (
    <div className="bg-neutral-900 rounded-lg border border-neutral-800 p-8">
      <h2 className="text-xl font-semibold mb-4">Select CSV File</h2>
      
      {errors.length > 0 && (
        <div className="mb-4 p-4 bg-red-950/50 border border-red-500/30 rounded">
          <p className="font-medium text-red-400 mb-2">Parsing Errors:</p>
          <ul className="list-disc list-inside text-sm text-red-300">
            {errors.map((err, i) => <li key={i}>{err}</li>)}
          </ul>
        </div>
      )}

      <div 
        id="csv-drop-zone"
        className={`border-2 border-dashed rounded-lg p-12 text-center transition-colors ${
          isDragging 
            ? 'border-blue-500 bg-blue-950/30' 
            : 'border-neutral-700 hover:border-blue-400'
        }`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <input
          type="file"
          accept=".csv"
          onChange={onFileSelect}
          className="hidden"
          id="csv-upload"
        />
        <label htmlFor="csv-upload" className="cursor-pointer block">
          <div className="mb-4"><FileText className="w-12 h-12 text-neutral-400 mx-auto" /></div>
          <p className="text-lg font-medium mb-2">
            {isDragging ? 'Drop CSV file here' : 'Drop FSX CSV here or click to browse'}
          </p>
          <p className="text-sm text-neutral-400">Supported: FSX Play practice session exports</p>
        </label>
      </div>

      <div className="mt-6 p-4 bg-neutral-800 border border-neutral-700 rounded">
        <p className="text-sm text-neutral-300">
          <strong className="text-white">Expected format:</strong> FSX Play practice session CSV with headers like "Shot Number", "Club Name", "Carry (yds)", etc.
        </p>
      </div>
    </div>
  );
}

function PreviewStep({ 
  shots, 
  onToggleShot, 
  onNext, 
  onBack 
}: { 
  shots: ParsedShot[]; 
  onToggleShot: (idx: number) => void;
  onNext: () => void;
  onBack: () => void;
}) {
  const selectedCount = shots.filter(s => s.selected).length;
  const clubCounts = shots.reduce((acc, s) => {
    acc[s.club] = (acc[s.club] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  return (
    <div className="bg-neutral-900 rounded-lg border border-neutral-800 p-6">
      <h2 className="text-xl font-semibold mb-4">Preview Shots</h2>
      
      <div className="mb-4 flex items-center gap-4">
        <div className="text-sm">
          <span className="font-medium">{selectedCount}</span> of {shots.length} shots selected
        </div>
        <div className="text-sm text-neutral-300">
          Clubs: {Object.entries(clubCounts).map(([club, count]) => `${club} (${count})`).join(', ')}
        </div>
      </div>

      <div className="overflow-x-auto max-h-96 overflow-y-auto border rounded">
        <table className="w-full text-sm">
          <thead className="bg-neutral-800/50 sticky top-0">
            <tr>
              <th className="p-2 text-left">
                <input 
                  type="checkbox" 
                  checked={shots.every(s => s.selected)}
                  onChange={(e) => {
                    shots.forEach((_, i) => {
                      if (shots[i].selected !== e.target.checked) {
                        onToggleShot(i);
                      }
                    });
                  }}
                />
              </th>
              <th className="p-2 text-left">#</th>
              <th className="p-2 text-left">Club</th>
              <th className="p-2 text-right">Carry (yd)</th>
              <th className="p-2 text-right">Offline (yd)</th>
              <th className="p-2 text-right">Spin (rpm)</th>
              <th className="p-2 text-right">Launch (°)</th>
              <th className="p-2 text-right">Smash</th>
              <th className="p-2 text-left">Warnings</th>
            </tr>
          </thead>
          <tbody>
            {shots.map((shot, idx) => (
              <tr 
                key={idx} 
                className={`border-t border-neutral-800 ${!shot.selected ? 'opacity-40' : ''} ${shot.warnings.length > 0 ? 'bg-yellow-950/30' : ''}`}
              >
                <td className="p-2">
                  <input 
                    type="checkbox" 
                    checked={shot.selected}
                    onChange={() => onToggleShot(idx)}
                  />
                </td>
                <td className="p-2 text-neutral-300">{shot.shot_number}</td>
                <td className="p-2 font-medium">{shot.club}</td>
                <td className="p-2 text-right">{shot.carry_yd.toFixed(1)}</td>
                <td className="p-2 text-right">{shot.offline_yd.toFixed(1)}</td>
                <td className="p-2 text-right">{shot.total_spin_rpm?.toFixed(0) ?? '-'}</td>
                <td className="p-2 text-right">{shot.launch_deg?.toFixed(1) ?? '-'}</td>
                <td className="p-2 text-right">{shot.smash?.toFixed(2) ?? '-'}</td>
                <td className="p-2 text-xs text-yellow-700">
                  {shot.warnings.map((w, i) => <div key={i}>⚠️ {w}</div>)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-6 flex justify-between">
        <button 
          onClick={onBack}
          className="px-4 py-2 border border-neutral-700 rounded-lg hover:bg-neutral-800 text-neutral-300 transition-colors"
        >
          ← Back
        </button>
        <button 
          onClick={onNext}
          disabled={selectedCount === 0}
          className="px-6 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Select Drill →
        </button>
      </div>
    </div>
  );
}

function DrillSelectStep({ onSelectDrill, onBack }: { onSelectDrill: (drillId: string) => void; onBack: () => void }) {
  const [drills, setDrills] = useState<DrillDefinition[]>([]);
  const [loading, setLoading] = useState(true);

  // Load drills on mount
  useEffect(() => {
    const loadDrills = async () => {
      try {
        const res = await fetch('/api/drills');
        const data = await res.json();
        if (Array.isArray(data)) {
          setDrills(data);
        } else {
          console.error('API returned non-array data:', data);
          setDrills([]);
        }
      } catch (error) {
        console.error('Failed to load drills:', error);
      } finally {
        setLoading(false);
      }
    };
    loadDrills();
  }, []);

  if (loading) {
    return <div className="text-center py-12">Loading drills...</div>;
  }

  return (
    <div className="bg-neutral-900 rounded-lg border border-neutral-800 p-6">
      <h2 className="text-xl font-semibold mb-4">Select Drill</h2>
      
      <div className="grid gap-4">
        {drills.filter(drill => drill && drill.id).map(drill => {
          // API already handles null filtering from rulesJson
          // Safe access with fallbacks for nullable properties
          const distances = Array.isArray(drill.distances_yd) ? drill.distances_yd : [];
          const shotsPerDistance = typeof drill.shots_per_distance === 'number' ? drill.shots_per_distance : 0;
          const uploadCriteria = drill.upload_criteria;

          // Build description for drills with defined structure
          const hasStructure = distances.length > 0 || shotsPerDistance > 0;
          const description = hasStructure 
            ? `${distances.length > 0 ? distances.join(', ') + ' yards' : ''} ${shotsPerDistance > 0 ? `• ${shotsPerDistance} shots per distance` : ''}`
            : 'Flexible practice - no predefined targets';
          
          return (
            <div 
              key={drill.id}
              onClick={() => onSelectDrill(drill.id)}
              className="p-4 border border-neutral-700 rounded-lg hover:border-blue-400 hover:bg-neutral-800/50 cursor-pointer transition-colors"
            >
              <h3 className="font-semibold text-white">{drill.name}</h3>
              <p className="text-sm text-neutral-300 mt-1">
                {description}
              </p>
              {uploadCriteria && uploadCriteria.expected_clubs && (
                <p className="text-xs text-neutral-400 mt-2">
                  Expects: {uploadCriteria.expected_clubs?.join(', ') || 'Any clubs'} • {uploadCriteria.total_shots || 'Variable'} total shots
                </p>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-6">
        <button 
          onClick={onBack}
          className="px-4 py-2 border border-neutral-700 rounded-lg hover:bg-neutral-800 text-neutral-300 transition-colors"
        >
          ← Back
        </button>
      </div>
    </div>
  );
}

function MappingStep({ 
  clubGroups, 
  drill, 
  warnings,
  onUpdateMapping,
  onNext, 
  onBack 
}: { 
  clubGroups: ClubGroup[];
  drill: DrillDefinition;
  warnings: string[];
  onUpdateMapping: (groups: ClubGroup[]) => void;
  onNext: () => void;
  onBack: () => void;
}) {
  const distances = (drill.distances_yd && Array.isArray(drill.distances_yd)) ? drill.distances_yd : [];

  // If this is a flexible_clusters drill, skip directly to confirm
  if (drill.upload_criteria?.mapping_type === 'flexible_clusters') {
    return (
      <div className="bg-neutral-900 rounded-lg border border-neutral-800 p-6">
        <h2 className="text-xl font-semibold mb-4">Free Practice - No Mapping Needed</h2>
        
        <div className="mb-4 p-4 bg-neutral-800 border border-neutral-700 rounded">
          <p className="font-medium text-blue-400 mb-2">✓ Automatic Target Creation</p>
          <p className="text-sm text-neutral-300">
            This drill automatically creates targets from your shots. No manual mapping required!
          </p>
        </div>

        <div className="mt-6 flex justify-between">
          <button 
            onClick={onBack}
            className="px-4 py-2 border border-neutral-700 rounded-lg hover:bg-neutral-800 text-neutral-300 transition-colors"
          >
            ← Back
          </button>
          <button 
            onClick={onNext}
            className="px-6 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
          >
            Continue →
          </button>
        </div>
      </div>
    );
  }
  
  return (
    <div className="bg-neutral-900 rounded-lg border border-neutral-800 p-6">
      <h2 className="text-xl font-semibold mb-4">Map Shots to Targets</h2>
      
      {distances.length === 0 && (
        <div className="mb-4 p-4 bg-red-950/50 border border-red-500/30 rounded">
          <p className="font-medium text-red-400 mb-2">⚠️ Error: No target distances found for this drill</p>
          <p className="text-sm text-red-300">
            Make sure drills are loaded in the database. Run: <code className="px-1 bg-red-950/50">npm run load:drills</code>
          </p>
          <details className="mt-2">
            <summary className="text-xs cursor-pointer text-red-400">Debug info</summary>
            <pre className="text-xs mt-2 bg-neutral-800 p-2 rounded overflow-auto text-neutral-300">
              {JSON.stringify(drill, null, 2)}
            </pre>
          </details>
        </div>
      )}
      
      {warnings.length > 0 && (
        <div className="mb-4 p-4 bg-yellow-950/50 border border-yellow-500/30 rounded">
          <p className="font-medium text-yellow-400 mb-2">⚠️ Validation Warnings:</p>
          <ul className="list-disc list-inside text-sm text-yellow-300">
            {warnings.map((w, i) => <li key={i}>{w}</li>)}
          </ul>
        </div>
      )}

      <div className="mb-6">
        <h3 className="font-medium mb-3">Club Groups Detected:</h3>
        <div className="space-y-3">
          {clubGroups.map((group, idx) => (
            <div key={idx} className="p-4 border border-neutral-700 rounded-lg bg-neutral-800/50">
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-semibold text-lg">{group.club}</span>
                  <span className="text-neutral-300 ml-3">{group.shots.length} shots</span>
                  <span className="text-xs text-neutral-400 ml-2">
                    (#{group.shots[0].shot_number} - #{group.shots[group.shots.length - 1].shot_number})
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <label className="text-sm text-neutral-300">Target:</label>
                  <select 
                    value={group.mappedTarget ?? ''}
                    onChange={(e) => {
                      const updated = [...clubGroups];
                      updated[idx].mappedTarget = e.target.value ? Number(e.target.value) : undefined;
                      onUpdateMapping(updated);
                    }}
                    className="px-3 py-1 border rounded"
                  >
                    <option value="">-- Skip --</option>
                    {distances.map(dist => (
                      <option key={dist} value={dist}>{dist} yards</option>
                    ))}
                  </select>
                  {group.suggestedTarget && (
                    <span className="text-xs text-green-600">✓ Auto-mapped</span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-6 flex justify-between">
        <button 
          onClick={onBack}
          className="px-4 py-2 border border-neutral-700 rounded-lg hover:bg-neutral-800 text-neutral-300 transition-colors"
        >
          ← Back
        </button>
        <button 
          onClick={onNext}
          className="px-6 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
        >
          Review & Save →
        </button>
      </div>
    </div>
  );
}

// Round Confirm Step - Show round summary before upload
function RoundConfirmStep({
  file,
  roundData,
  onSave,
  onBack,
}: {
  file: File;
  roundData: any[];
  onSave: (notes: string) => Promise<void>;
  onBack: () => void;
}) {
  const [notes, setNotes] = useState('');
  
  const firstRow = roundData[0] || {};
  const holeCount = new Set(roundData.map((r: any) => r.hole)).size;
  const courseName = firstRow.session_course || 'Unknown Course';
  const sessionDate = firstRow.session_date || 'Unknown Date';
  const sessionPar = firstRow.session_par || '?';
  const sessionTees = firstRow.session_tees || 'Unknown';
  
  // Calculate projected score (shots in CSV + putts)
  const holeGroups = new Map<number, any[]>();
  roundData.forEach((shot: any) => {
    const hole = parseInt(shot.hole);
    if (!holeGroups.has(hole)) {
      holeGroups.set(hole, []);
    }
    holeGroups.get(hole)!.push(shot);
  });
  
  let projectedScore = 0;
  holeGroups.forEach((holeShots) => {
    const autoPutts = parseInt(holeShots[0].auto_putt_strokes) || 0;
    projectedScore += holeShots.length + autoPutts;
  });
  
  const totalPutts = roundData.reduce((sum, shot) => {
    return sum + (parseInt(shot.auto_putt_strokes) || 0);
  }, 0);

  return (
    <div className="bg-neutral-900 rounded-lg border border-neutral-800 p-6">
      <h2 className="text-xl font-semibold mb-4">Confirm Round Upload</h2>
      
      <div className="space-y-4 mb-6">
        <div className="p-4 bg-neutral-800 border border-neutral-700 rounded">
          <h3 className="font-semibold mb-2 text-white">🏌️ Round Summary</h3>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <span className="text-neutral-400">File:</span>
              <span className="ml-2 font-medium text-white">{file.name}</span>
            </div>
            <div>
              <span className="text-neutral-400">Course:</span>
              <span className="ml-2 font-medium text-white">{courseName}</span>
            </div>
            <div>
              <span className="text-neutral-400">Date:</span>
              <span className="ml-2 font-medium text-white">{sessionDate}</span>
            </div>
            <div>
              <span className="text-neutral-400">Tees:</span>
              <span className="ml-2 font-medium text-white">{sessionTees}</span>
            </div>
            <div>
              <span className="text-neutral-400">Par:</span>
              <span className="ml-2 font-medium text-white">{sessionPar}</span>
            </div>
            <div>
              <span className="text-neutral-400">Holes:</span>
              <span className="ml-2 font-medium text-white">{holeCount}</span>
            </div>
            <div>
              <span className="text-neutral-400">Projected Score:</span>
              <span className="ml-2 font-bold text-blue-600">{projectedScore}</span>
              <span className="ml-1 text-xs text-neutral-400">
                ({sessionPar !== '?' ? (projectedScore - parseInt(sessionPar) > 0 ? '+' : '') + (projectedScore - parseInt(sessionPar)) : ''})
              </span>
            </div>
            <div>
              <span className="text-neutral-400">Shots Hit:</span>
              <span className="ml-2 font-medium">{roundData.length}</span>
            </div>
            <div>
              <span className="text-neutral-400">Auto Putts:</span>
              <span className="ml-2 font-medium">{totalPutts}</span>
            </div>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">
            Notes (optional)
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Add notes about this round..."
            className="w-full px-3 py-2 border rounded resize-none"
            rows={3}
          />
        </div>
      </div>

      <div className="p-4 bg-neutral-800 border border-green-500/30 rounded mb-6">
        <p className="text-sm text-neutral-200">
          <strong className="text-green-400">✅ Ready to Upload:</strong> This round will be saved with hole-by-hole stats (Score, FIR, GIR, Putts) calculated automatically.
        </p>
      </div>

      <div className="flex justify-between">
        <button 
          onClick={onBack}
          className="px-4 py-2 border border-neutral-700 rounded-lg hover:bg-neutral-800 text-neutral-300 transition-colors"
        >
          ← Back
        </button>
        <button 
          onClick={() => onSave(notes)}
          className="px-6 py-2 bg-green-500 text-white rounded hover:bg-green-600 font-medium"
        >
          💾 Save Round
        </button>
      </div>
    </div>
  );
}

// Practice Confirm Step
function ConfirmStep({
  file,
  shots,
  drill,
  clubGroups,
  onSave,
  onBack
}: {
  file: File;
  shots: ParsedShot[];
  drill: DrillDefinition;
  clubGroups: ClubGroup[];
  onSave: (notes: string) => Promise<void>;
  onBack: () => void;
}) {
  const [notes, setNotes] = useState('');
  const mappedGroups = clubGroups.filter(g => g.mappedTarget !== undefined);
  const skippedGroups = clubGroups.filter(g => g.mappedTarget === undefined);

  return (
    <div className="bg-neutral-900 rounded-lg border border-neutral-800 p-6">
      <h2 className="text-xl font-semibold mb-4">Confirm & Save</h2>
      
      <div className="space-y-4 mb-6">
        <div className="p-4 bg-neutral-800 border border-neutral-700 rounded">
          <h3 className="font-semibold mb-2 text-white">Session Summary</h3>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <span className="text-neutral-400">File:</span>
              <span className="ml-2 font-medium text-white">{file.name}</span>
            </div>
            <div>
              <span className="text-neutral-400">Drill:</span>
              <span className="ml-2 font-medium text-white">{drill.name}</span>
            </div>
            <div>
              <span className="text-neutral-400">Total Shots:</span>
              <span className="ml-2 font-medium text-white">{shots.length}</span>
            </div>
            <div>
              <span className="text-neutral-400">Targets Mapped:</span>
              <span className="ml-2 font-medium text-white">{mappedGroups.length} of {Array.isArray(drill.distances_yd) ? drill.distances_yd.length : 0}</span>
            </div>
          </div>
        </div>

        <div>
          <h3 className="font-semibold mb-2">Target Mappings:</h3>
          <div className="space-y-2">
            {drill.upload_criteria?.mapping_type === 'sequential_distances' ? (
              // Sequential mapping display
              (() => {
                const safeDistances = (drill.distances_yd && Array.isArray(drill.distances_yd)) ? drill.distances_yd : [];
                return safeDistances.map((distance, i) => {
                const shotsPerDistance = typeof drill.shots_per_distance === 'number' ? drill.shots_per_distance : 0;
                const startShot = i * shotsPerDistance + 1;
                const endShot = (i + 1) * shotsPerDistance;
                return (
                  <div key={i} className="flex items-center justify-between p-3 bg-neutral-800 border border-neutral-700 rounded text-sm">
                    <span className="text-white">
                      <strong>Shots {startShot}-{endShot}</strong> ({shotsPerDistance} shots)
                    </span>
                    <span className="text-green-400">→ {distance} yards</span>
                  </div>
                );
              });
              })()
            ) : drill.upload_criteria?.mapping_type === 'flexible_clusters' ? (
              // Flexible clusters (DRILL-000) - show auto-creation message
              <div className="p-4 bg-neutral-800 border border-neutral-700 rounded">
                <p className="font-medium text-blue-400 mb-1">✓ Automatic Target Creation</p>
                <p className="text-sm text-neutral-300">
                  Targets will be automatically created from your {shots.length} shot{shots.length !== 1 ? 's' : ''} based on distance clustering.
                </p>
                <p className="text-xs text-neutral-400 mt-2">
                  Shots detected: {clubGroups.map(g => `${g.club} (${g.shots.length})`).join(', ')}
                </p>
              </div>
            ) : (
              // Original club-based display for manual mapping drills
              <>
                {mappedGroups.map((group, i) => (
                  <div key={i} className="flex items-center justify-between p-3 bg-neutral-800 border border-neutral-700 rounded text-sm">
                    <span className="text-white">
                      <strong>{group.club}</strong> ({group.shots.length} shots)
                    </span>
                    <span className="text-green-400">→ {group.mappedTarget} yards</span>
                  </div>
                ))}
                {skippedGroups.map((group, i) => (
                  <div key={i} className="flex items-center justify-between p-3 bg-neutral-800 border border-neutral-700 rounded-lg text-sm opacity-60">
                    <span>
                      <strong>{group.club}</strong> ({group.shots.length} shots)
                    </span>
                    <span className="text-neutral-400">Skipped</span>
                  </div>
                ))}
              </>
            )}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">
            Notes (optional)
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Add notes about this session..."
            className="w-full px-3 py-2 border rounded resize-none"
            rows={3}
          />
        </div>
      </div>

      <div className="p-4 bg-neutral-800 border border-green-500/30 rounded mb-6">
        <p className="text-sm text-neutral-200">
          <strong className="text-green-400">✅ Auto-Scoring Enabled:</strong> Your session will be automatically scored when you save. Results will appear immediately on the session detail page.
        </p>
      </div>

      <div className="flex justify-between">
        <button 
          onClick={onBack}
          className="px-4 py-2 border border-neutral-700 rounded-lg hover:bg-neutral-800 text-neutral-300 transition-colors"
        >
          ← Back
        </button>
        <button 
          onClick={() => onSave(notes)}
          className="px-6 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 font-medium transition-colors"
        >
          Save Session
        </button>
      </div>
    </div>
  );
}
