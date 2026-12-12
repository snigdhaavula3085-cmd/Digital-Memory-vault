import { Heart, PlusCircle } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { EmptyState } from "../components/common/EmptyState";
import { LoadingSpinner } from "../components/common/LoadingSpinner";
import { MemoryCard } from "../components/memories/MemoryCard";
import { ShareModal } from "../components/memories/ShareModal";
import { useToast } from "../hooks/useToast";
import { extractErrorMessage } from "../services/api";
import { memoryService } from "../services/memoryService";
import { Memory } from "../types";

export function FavoritesPage() {
  const { showToast } = useToast();
  const [memories, setMemories] = useState<Memory[]>([]);
  const [loading, setLoading] = useState(true);
  const [shareMemory, setShareMemory] = useState<Memory | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await memoryService.list({ favorite: true, archived: "all" });
      setMemories(res.results || []);
    } catch (err) {
      showToast(extractErrorMessage(err, "Failed to load favorites."), "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleToggleFavorite = async (mem: Memory) => {
    try {
      await memoryService.toggleFavorite(mem.id);
      showToast("Updated favorites.", "info");
      load();
    } catch (err) {
      showToast(extractErrorMessage(err, "Could not update favorite."), "error");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900">Favorite Memories</h1>
          <p className="mt-1 text-sm text-slate-500">Your most cherished moments, starred for quick revisiting.</p>
        </div>
        <Link to="/memories" className="btn-secondary text-xs">
          Browse All Memories
        </Link>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading favorite memories..." />
      ) : memories.length === 0 ? (
        <EmptyState
          icon={Heart}
          title="No favorite memories yet"
          description="Click the heart icon on any photograph, diary entry, or note to keep it pinned here."
          action={
            <Link to="/memories" className="btn-primary">
              <PlusCircle className="h-4 w-4" /> Explore Vault
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {memories.map((mem) => (
            <MemoryCard
              key={mem.id}
              memory={mem}
              onToggleFavorite={handleToggleFavorite}
              onShare={setShareMemory}
            />
          ))}
        </div>
      )}

      <ShareModal memory={shareMemory} onClose={() => setShareMemory(null)} />
    </div>
  );
}
