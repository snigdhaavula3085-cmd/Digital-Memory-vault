import { Calendar, Eye, EyeOff, History, Sparkles } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { EmptyState } from "../components/common/EmptyState";
import { LoadingSpinner } from "../components/common/LoadingSpinner";
import { MemoryCard } from "../components/memories/MemoryCard";
import { ShareModal } from "../components/memories/ShareModal";
import { useToast } from "../hooks/useToast";
import { extractErrorMessage } from "../services/api";
import { memoryService } from "../services/memoryService";
import { Memory, OnThisDayResponse } from "../types";

export function OnThisDayPage() {
  const { showToast } = useToast();
  const [refDate, setRefDate] = useState(new Date().toISOString().slice(0, 10));
  const [includeHidden, setIncludeHidden] = useState(false);
  const [data, setData] = useState<OnThisDayResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [shareMemory, setShareMemory] = useState<Memory | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await memoryService.getOnThisDay(refDate, includeHidden);
      setData(res);
    } catch (err) {
      showToast(extractErrorMessage(err, "Failed to load On This Day flashbacks."), "error");
    } finally {
      setLoading(false);
    }
  }, [refDate, includeHidden, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleToggleFavorite = async (mem: Memory) => {
    try {
      await memoryService.toggleFavorite(mem.id);
      load();
    } catch (err) {
      showToast(extractErrorMessage(err, "Failed to update favorite."), "error");
    }
  };

  const handleToggleRewindHide = async (mem: Memory) => {
    try {
      const res = await memoryService.toggleRewindHide(mem.id);
      showToast(
        res.is_hidden_from_rewind ? "Hidden from On This Day rewind." : "Restored to On This Day rewind.",
        "info"
      );
      load();
    } catch (err) {
      showToast(extractErrorMessage(err, "Could not update rewind visibility."), "error");
    }
  };

  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-3xl border border-indigo-200/70 bg-gradient-to-br from-indigo-600 via-violet-600 to-slate-900 p-7 text-white shadow-soft dark:border-white/10">
        <div className="pointer-events-none absolute -right-10 -top-10 h-52 w-52 rounded-full bg-fuchsia-400/25 blur-2xl" />
        <div className="relative flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold text-indigo-100 backdrop-blur-md">
              <Sparkles className="h-3.5 w-3.5" /> Memory Rewind · On This Day
            </span>
            <h1 className="mt-2.5 font-serif text-2xl font-bold sm:text-3xl">Flashbacks From Previous Years</h1>
            <p className="mt-1 max-w-2xl text-sm text-indigo-100/90">
              Automatically finds photographs, notes, and milestones captured on this exact calendar day in earlier years
              (with Feb 29 leap-year handling).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2">
              <Calendar className="h-4 w-4 text-lavender-200" />
              <input
                type="date"
                value={refDate}
                onChange={(e) => setRefDate(e.target.value)}
                className="bg-transparent text-xs font-semibold text-white focus:outline-none"
              />
            </div>

            {data && data.hidden_count > 0 && (
              <button
                type="button"
                onClick={() => setIncludeHidden((h) => !h)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/20"
              >
                {includeHidden ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                {includeHidden ? "Hide Hidden" : `Show Hidden (${data.hidden_count})`}
              </button>
            )}
          </div>
        </div>
      </div>

      {loading ? (
        <LoadingSpinner label="Scanning previous years for flashbacks..." />
      ) : !data || data.flashbacks.length === 0 ? (
        <EmptyState
          icon={History}
          title="No flashbacks for this date yet"
          description="Upload an old photo with EXIF capture metadata or manually enter a past capture date (such as 1, 3, or 5 years ago) to see it appear here."
          action={
            <Link to="/add-memory" className="btn-primary">
              Add Dated Memory
            </Link>
          }
        />
      ) : (
        <div className="space-y-8">
          {data.flashbacks.map((group) => (
            <section key={group.years_ago} className="space-y-4">
              <div className="flex items-center gap-3">
                <span className="rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-1.5 text-xs font-extrabold text-white shadow-sm">
                  {group.label}
                </span>
                <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">Captured in {group.year}</span>
                <div className="h-px flex-1 bg-slate-200 dark:bg-white/10" />
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {group.memories.map((mem) => (
                  <MemoryCard
                    key={mem.id}
                    memory={mem}
                    showRewindHide
                    onToggleFavorite={handleToggleFavorite}
                    onToggleRewindHide={handleToggleRewindHide}
                    onShare={setShareMemory}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <ShareModal memory={shareMemory} onClose={() => setShareMemory(null)} />
    </div>
  );
}
