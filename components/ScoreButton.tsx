"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface ScoreButtonProps {
  sessionId: string;
}

export function ScoreButton({ sessionId }: ScoreButtonProps) {
  const [isScoring, setIsScoring] = useState(false);
  const router = useRouter();

  const handleScore = async (e: React.MouseEvent) => {
    e.preventDefault(); // Prevent Link navigation
    e.stopPropagation();
    
    if (isScoring) return;
    
    setIsScoring(true);
    
    try {
      const res = await fetch(`/api/sessions/${sessionId}/score`, {
        method: 'POST',
      });
      
      const result = await res.json();
      
      if (!res.ok) {
        throw new Error(result.error || 'Scoring failed');
      }
      
      alert(`Scored! ${result.normalizedScore}/100 (${result.scoringDuration}ms)`);
      router.refresh(); // Refresh server component data
    } catch (error) {
      alert(`Scoring failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setIsScoring(false);
    }
  };

  return (
    <button
      onClick={handleScore}
      disabled={isScoring}
      className="px-3 py-1.5 bg-blue-600 text-white text-xs rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
    >
      {isScoring ? 'Scoring...' : 'Score'}
    </button>
  );
}
