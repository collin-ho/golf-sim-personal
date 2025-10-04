"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";

interface DeleteButtonProps {
  itemId: string;
  itemType: "session" | "round";
  itemName: string;
  onDelete?: () => void;
}

export function DeleteButton({ itemId, itemType, itemName, onDelete }: DeleteButtonProps) {
  const [isDeleting, setIsDeleting] = useState(false);
  const router = useRouter();

  const handleDelete = async (e: React.MouseEvent) => {
    e.preventDefault(); // Prevent Link navigation
    e.stopPropagation();
    
    if (isDeleting) return;
    
    // Confirmation dialog
    const confirmed = window.confirm(
      `Are you sure you want to delete this ${itemType}?\n\n${itemName}\n\nThis action cannot be undone.`
    );
    
    if (!confirmed) return;
    
    setIsDeleting(true);
    
    try {
      const endpoint = itemType === "session" 
        ? `/api/sessions/${itemId}`
        : `/api/rounds/${itemId}`;
        
      const res = await fetch(endpoint, {
        method: 'DELETE',
      });
      
      if (!res.ok) {
        const result = await res.json();
        throw new Error(result.error || 'Delete failed');
      }
      
      // Success - refresh the page or call callback
      if (onDelete) {
        onDelete();
      } else {
        router.refresh();
      }
      
    } catch (error) {
      alert(`Delete failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <button
      onClick={handleDelete}
      disabled={isDeleting}
      className="p-1.5 text-neutral-400 hover:text-red-400 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      title={`Delete ${itemType}`}
    >
      <Trash2 className="w-4 h-4" />
    </button>
  );
}
