import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon } from "lucide-react";
import { apiRequest } from "../api/client";
import MemoryCard from "../components/MemoryCard";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export default function TimelinePage({ onOpenMemory, onShareMemory, refreshKey }) {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [selectedDay, setSelectedDay] = useState("");
  const [data, setData] = useState({ calendar_counts: {}, memories: [] });

  useEffect(() => {
    const params = new URLSearchParams({ year: String(year), month: String(month) });
    if (selectedDay) params.set("date", selectedDay);
    apiRequest(`/memories/timeline/?${params.toString()}`)
      .then(setData)
      .catch(() => {});
  }, [year, month, selectedDay, refreshKey]);

  const daysInMonth = new Date(year, month, 0).getDate();
  const firstWeekday = new Date(year, month - 1, 1).getDay();

  const shiftMonth = (delta) => {
    setSelectedDay("");
    let nextMonth = month + delta;
    let nextYear = year;
    if (nextMonth > 12) {
      nextMonth = 1;
      nextYear += 1;
    } else if (nextMonth < 1) {
      nextMonth = 12;
      nextYear -= 1;
    }
    setMonth(nextMonth);
    setYear(nextYear);
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      {/* Interactive Calendar */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5 h-fit">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-bold text-white">
            <CalendarIcon className="h-4 w-4 text-indigo-400" />
            {MONTHS[month - 1]} {year}
          </h3>
          <div className="flex gap-1">
            <button onClick={() => shiftMonth(-1)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button onClick={() => shiftMonth(1)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-slate-500 mb-2">
          {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
            <span key={d}>{d}</span>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1">
          {Array.from({ length: firstWeekday }).map((_, i) => (
            <div key={`empty-${i}`} />
          ))}
          {Array.from({ length: daysInMonth }).map((_, idx) => {
            const dayNum = idx + 1;
            const iso = `${year}-${String(month).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`;
            const count = data.calendar_counts?.[iso] || 0;
            const isSelected = selectedDay === iso;

            return (
              <button
                key={iso}
                onClick={() => setSelectedDay(isSelected ? "" : iso)}
                className={`relative flex h-9 flex-col items-center justify-center rounded-lg text-xs transition ${
                  isSelected
                    ? "bg-indigo-600 font-bold text-white"
                    : count > 0
                      ? "bg-indigo-500/15 font-semibold text-indigo-200 border border-indigo-500/30 hover:bg-indigo-500/25"
                      : "text-slate-400 hover:bg-slate-800"
                }`}
              >
                {dayNum}
                {count > 0 && (
                  <span className="absolute bottom-1 h-1 w-1 rounded-full bg-indigo-400" />
                )}
              </button>
            );
          })}
        </div>

        {selectedDay && (
          <button
            onClick={() => setSelectedDay("")}
            className="mt-4 w-full rounded-xl border border-slate-700 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
          >
            Show All Chronological Memories
          </button>
        )}
      </div>

      {/* Chronological Timeline */}
      <div className="lg:col-span-2 space-y-4">
        <div>
          <h2 className="text-2xl font-bold text-white">
            {selectedDay ? `Memories on ${selectedDay}` : "Interactive Memory Timeline"}
          </h2>
          <p className="text-xs text-slate-400">
            Ordered chronologically by original capture date or event date
          </p>
        </div>

        {data.memories.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-800 p-10 text-center text-sm text-slate-400">
            No memories recorded for this selection.
          </div>
        ) : (
          <div className="relative space-y-4 border-l-2 border-slate-800 pl-6">
            {data.memories.map((mem) => (
              <div key={mem.id} className="relative">
                <span className="absolute -left-[31px] top-5 h-3 w-3 rounded-full border-2 border-slate-950 bg-indigo-500" />
                <div className="mb-1 text-xs font-semibold text-indigo-300">{mem.captured_date}</div>
                <MemoryCard memory={mem} onOpen={onOpenMemory} onShare={onShareMemory} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
