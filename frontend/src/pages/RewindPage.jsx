import { useEffect, useState } from "react";
import { Calendar, History, Sparkles } from "lucide-react";
import { apiRequest } from "../api/client";
import MemoryCard from "../components/MemoryCard";

export default function RewindPage({ onOpenMemory, onShareMemory, refreshKey }) {
  const [refDate, setRefDate] = useState(new Date().toISOString().slice(0, 10));
  const [data, setData] = useState({ flashbacks: [], total_flashbacks: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiRequest(`/memories/on-this-day/?date=${refDate}`)
      .then(setData)
      .catch(() => setData({ flashbacks: [], total_flashbacks: 0 }))
      .finally(() => setLoading(false));
  }, [refDate, refreshKey]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-violet-500/30 bg-gradient-to-r from-indigo-950/60 via-violet-950/40 to-slate-900 p-6">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-violet-500/20 px-3 py-1 text-xs font-semibold text-violet-300">
            <Sparkles className="h-3.5 w-3.5" /> Memory Rewind — On This Day
          </div>
          <h2 className="mt-2 text-2xl font-bold text-white">Flashbacks From Previous Years</h2>
          <p className="mt-1 text-sm text-slate-300">
            Automatically rediscover photographs, notes, and stories captured on this exact day in past years.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2">
          <Calendar className="h-4 w-4 text-indigo-400" />
          <input
            type="date"
            value={refDate}
            onChange={(e) => setRefDate(e.target.value)}
            className="bg-transparent text-xs text-white focus:outline-none"
          />
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-400">Rewinding your timeline...</div>
      ) : data.flashbacks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 p-12 text-center">
          <History className="mx-auto mb-3 h-8 w-8 text-slate-600" />
          <p className="text-sm text-slate-300">No flashbacks found for this date in previous years.</p>
          <p className="mt-1 text-xs text-slate-500">
            Try preserving a memory with a past capture date (e.g., 1 or 3 years ago today) to see it appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {data.flashbacks.map((group) => (
            <section key={group.years_ago} className="space-y-3">
              <div className="flex items-center gap-3">
                <span className="rounded-full bg-indigo-600 px-3.5 py-1 text-xs font-bold text-white shadow">
                  {group.label}
                </span>
                <span className="text-xs text-slate-400">Year {group.year}</span>
                <div className="h-px flex-1 bg-slate-800" />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {group.memories.map((mem) => (
                  <MemoryCard
                    key={mem.id}
                    memory={mem}
                    onOpen={onOpenMemory}
                    onShare={onShareMemory}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
