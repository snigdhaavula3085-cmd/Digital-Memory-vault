import { ChevronLeft, ChevronRight, Clock } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { EmptyState } from "../components/common/EmptyState";
import { LoadingSpinner } from "../components/common/LoadingSpinner";
import { MemoryCard } from "../components/memories/MemoryCard";
import { ShareModal } from "../components/memories/ShareModal";
import { useToast } from "../hooks/useToast";
import { extractErrorMessage } from "../services/api";
import { memoryService } from "../services/memoryService";
import { Memory } from "../types";

export function MemoryTimelinePage() {
  const { showToast } = useToast();
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth() + 1);
  const [selectedDay, setSelectedDay] = useState<string>("");
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [memories, setMemories] = useState<Memory[]>([]);
  const [loading, setLoading] = useState(true);
  const [shareMemory, setShareMemory] = useState<Memory | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await memoryService.getTimeline(year, month, selectedDay || undefined);
      setCounts(res.calendar_counts || {});
      setMemories(res.memories || []);
    } catch (err) {
      showToast(extractErrorMessage(err, "Failed to load timeline."), "error");
    } finally {
      setLoading(false);
    }
  }, [year, month, selectedDay, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const groupedByMonthYear = useMemo(() => {
    const groups: Array<{ key: string; label: string; items: Memory[] }> = [];
    const map = new Map<string, { key: string; label: string; items: Memory[] }>();
    for (const mem of memories) {
      const d = new Date(`${mem.captured_date}T00:00:00`);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const label = Number.isNaN(d.getTime())
        ? mem.captured_date
        : d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
      if (!map.has(key)) {
        const entry = { key, label, items: [] };
        map.set(key, entry);
        groups.push(entry);
      }
      map.get(key)!.items.push(mem);
    }
    return groups;
  }, [memories]);

  const shiftMonth = (delta: number) => {
    let m = month + delta;
    let y = year;
    if (m < 1) {
      m = 12;
      y -= 1;
    } else if (m > 12) {
      m = 1;
      y += 1;
    }
    setYear(y);
    setMonth(m);
    setSelectedDay("");
  };

  const daysInMonth = new Date(year, month, 0).getDate();
  const startWeekday = new Date(year, month - 1, 1).getDay();
  const monthLabel = new Date(year, month - 1, 1).toLocaleDateString("en-US", { month: "long", year: "numeric" });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-navy-900">Chronological Memory Timeline</h1>
        <p className="mt-1 text-sm text-slate-500">
          Your memories grouped cleanly by month and year—jump to any date using the calendar sidebar.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Monthly Filter Calendar */}
        <div className="vault-card h-fit p-5">
          <div className="flex items-center justify-between">
            <button type="button" onClick={() => shiftMonth(-1)} className="rounded-lg p-1.5 hover:bg-lavender-50">
              <ChevronLeft className="h-4 w-4 text-navy-800" />
            </button>
            <h2 className="text-sm font-bold text-navy-900">{monthLabel}</h2>
            <button type="button" onClick={() => shiftMonth(1)} className="rounded-lg p-1.5 hover:bg-lavender-50">
              <ChevronRight className="h-4 w-4 text-navy-800" />
            </button>
          </div>

          <div className="mt-4 grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-slate-400">
            {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>

          <div className="mt-2 grid grid-cols-7 gap-1">
            {Array.from({ length: startWeekday }).map((_, i) => (
              <div key={`empty-${i}`} />
            ))}
            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const dayNum = idx + 1;
              const iso = `${year}-${String(month).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`;
              const count = counts[iso] || 0;
              const active = selectedDay === iso;
              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => setSelectedDay(active ? "" : iso)}
                  className={`relative flex h-10 flex-col items-center justify-center rounded-xl text-xs font-semibold transition ${
                    active
                      ? "bg-navy-900 text-white"
                      : count > 0
                      ? "bg-lavender-100 text-navy-900 hover:bg-lavender-200"
                      : "text-slate-600 hover:bg-lavender-50"
                  }`}
                >
                  <span>{dayNum}</span>
                  {count > 0 && (
                    <span className={`text-[9px] font-bold ${active ? "text-lavender-200" : "text-lavender-600"}`}>
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {selectedDay && (
            <button type="button" onClick={() => setSelectedDay("")} className="btn-secondary mt-4 w-full text-xs">
              Show All Timeline Dates
            </button>
          )}
        </div>

        {/* Visual Grouped Timeline */}
        <div className="lg:col-span-2">
          {loading ? (
            <LoadingSpinner label="Building chronological timeline..." />
          ) : groupedByMonthYear.length === 0 ? (
            <EmptyState
              icon={Clock}
              title="No memories for this selection"
              description="Select another calendar date or add a new dated memory to build your timeline."
            />
          ) : (
            <div className="space-y-8">
              {groupedByMonthYear.map((group) => (
                <section key={group.key} className="relative border-l-2 border-lavender-300 pl-6 dark:border-slate-700">
                  <span className="absolute -left-[9px] top-1 h-4 w-4 rounded-full border-4 border-lavender-50 bg-navy-900 dark:border-navy-950 dark:bg-lavender-400" />
                  <div className="mb-4 flex items-center justify-between">
                    <h2 className="text-lg font-extrabold text-navy-900">{group.label}</h2>
                    <span className="rounded-full bg-lavender-100 px-3 py-0.5 text-xs font-bold text-navy-800">
                      {group.items.length} {group.items.length === 1 ? "memory" : "memories"}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    {group.items.map((mem) => (
                      <MemoryCard
                        key={mem.id}
                        memory={mem}
                        onToggleFavorite={async (m) => {
                          await memoryService.toggleFavorite(m.id);
                          load();
                        }}
                        onShare={setShareMemory}
                      />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      </div>

      <ShareModal memory={shareMemory} onClose={() => setShareMemory(null)} />
    </div>
  );
}
