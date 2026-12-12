import { Bell, Calendar as CalendarIcon, ChevronLeft, ChevronRight, Image as ImageIcon } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { EmptyState } from "../components/common/EmptyState";
import { LoadingSpinner } from "../components/common/LoadingSpinner";
import { MemoryCard } from "../components/memories/MemoryCard";
import { useToast } from "../hooks/useToast";
import { extractErrorMessage } from "../services/api";
import { memoryService } from "../services/memoryService";
import { reminderService } from "../services/reminderService";
import { CalendarReminderEvent, Memory } from "../types";
import { formatDate } from "../utils/format";

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export function CalendarPage() {
  const { showToast } = useToast();
  const now = new Date();
  const [viewMode, setViewMode] = useState<"month" | "year">("month");
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [selectedDay, setSelectedDay] = useState(now.toISOString().slice(0, 10));

  const [memoryCounts, setMemoryCounts] = useState<Record<string, number>>({});
  const [reminderEvents, setReminderEvents] = useState<Record<string, CalendarReminderEvent[]>>({});
  const [yearSummary, setYearSummary] = useState<Array<{ month: number; memoryCount: number; reminderCount: number }>>([]);
  const [dayMemories, setDayMemories] = useState<Memory[]>([]);
  const [loading, setLoading] = useState(true);

  const loadMonth = useCallback(async () => {
    setLoading(true);
    try {
      const [timelineRes, remCalRes] = await Promise.all([
        memoryService.getTimeline(year, month, selectedDay || undefined),
        reminderService.getCalendar(year, month),
      ]);
      setMemoryCounts(timelineRes.calendar_counts || {});
      setDayMemories(timelineRes.memories || []);
      setReminderEvents(remCalRes.events || {});
    } catch (err) {
      showToast(extractErrorMessage(err, "Failed to load calendar."), "error");
    } finally {
      setLoading(false);
    }
  }, [year, month, selectedDay, showToast]);

  const loadYear = useCallback(async () => {
    setLoading(true);
    try {
      const months = Array.from({ length: 12 }, (_, idx) => idx + 1);
      const responses = await Promise.all(
        months.map(async (m) => {
          const [tRes, rRes] = await Promise.all([
            memoryService.getTimeline(year, m),
            reminderService.getCalendar(year, m),
          ]);
          const memSum = Object.values(tRes.calendar_counts || {}).reduce((acc, v) => acc + v, 0);
          const remSum = Object.values(rRes.events || {}).reduce((acc, arr) => acc + arr.length, 0);
          return { month: m, memoryCount: memSum, reminderCount: remSum };
        })
      );
      setYearSummary(responses);
    } catch (err) {
      showToast(extractErrorMessage(err, "Failed to load yearly calendar."), "error");
    } finally {
      setLoading(false);
    }
  }, [year, showToast]);

  useEffect(() => {
    if (viewMode === "month") {
      loadMonth();
    } else {
      loadYear();
    }
  }, [viewMode, loadMonth, loadYear]);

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
  const monthLabel = `${MONTH_NAMES[month - 1]} ${year}`;
  const selectedReminders = selectedDay ? reminderEvents[selectedDay] || [] : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900">Memory & Reminder Calendar</h1>
          <p className="mt-1 text-sm text-slate-500">
            Switch between monthly and yearly views to explore memories and upcoming reminders.
          </p>
        </div>

        <div className="flex rounded-xl border border-lavender-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-800">
          {(["month", "year"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setViewMode(mode)}
              className={`rounded-lg px-4 py-1.5 text-xs font-bold capitalize transition ${
                viewMode === mode
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
              }`}
            >
              {mode} View
            </button>
          ))}
        </div>
      </div>

      {viewMode === "year" ? (
        <div className="vault-card p-6 space-y-5">
          <div className="flex items-center justify-between">
            <button type="button" onClick={() => setYear((y) => y - 1)} className="btn-secondary p-2">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <h2 className="text-lg font-extrabold text-navy-900">{year} Yearly Overview</h2>
            <button type="button" onClick={() => setYear((y) => y + 1)} className="btn-secondary p-2">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {loading ? (
            <LoadingSpinner label={`Loading ${year} overview...`} />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {yearSummary.map((item) => (
                <button
                  key={item.month}
                  type="button"
                  onClick={() => {
                    setMonth(item.month);
                    setSelectedDay("");
                    setViewMode("month");
                  }}
                  className={`rounded-2xl border p-4 text-left transition hover:-translate-y-0.5 ${
                    item.memoryCount > 0 || item.reminderCount > 0
                      ? "border-lavender-300 bg-lavender-50/70 dark:border-lavender-500/40 dark:bg-lavender-500/10"
                      : "border-lavender-200/70 bg-white dark:border-slate-800 dark:bg-slate-900"
                  }`}
                >
                  <p className="text-sm font-extrabold text-navy-900">{MONTH_NAMES[item.month - 1]}</p>
                  <div className="mt-3 flex flex-wrap gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 font-semibold text-navy-800 shadow-sm dark:bg-slate-800">
                      <ImageIcon className="h-3.5 w-3.5 text-lavender-600" /> {item.memoryCount} memories
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2 py-1 font-semibold text-amber-800">
                      <Bell className="h-3.5 w-3.5" /> {item.reminderCount} reminders
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="vault-card p-5 lg:col-span-2">
            <div className="mb-4 flex items-center justify-between">
              <button type="button" onClick={() => shiftMonth(-1)} className="btn-secondary p-2">
                <ChevronLeft className="h-4 w-4" />
              </button>
              <h2 className="flex items-center gap-2 text-base font-extrabold text-navy-900">
                <CalendarIcon className="h-4 w-4 text-lavender-600" />
                {monthLabel}
              </h2>
              <button type="button" onClick={() => shiftMonth(1)} className="btn-secondary p-2">
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="mb-2 grid grid-cols-7 gap-2 text-center text-xs font-bold text-slate-400">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                <span key={d}>{d}</span>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-2">
              {Array.from({ length: startWeekday }).map((_, i) => (
                <div key={`empty-${i}`} className="h-20 rounded-xl bg-lavender-50/30 dark:bg-slate-800/30" />
              ))}
              {Array.from({ length: daysInMonth }).map((_, idx) => {
                const dayNum = idx + 1;
                const iso = `${year}-${String(month).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`;
                const memCount = memoryCounts[iso] || 0;
                const rems = reminderEvents[iso] || [];
                const active = selectedDay === iso;

                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => setSelectedDay(iso)}
                    className={`flex h-20 flex-col justify-between rounded-xl border p-2 text-left transition ${
                      active
                        ? "border-indigo-600 bg-indigo-600 text-white shadow-sm ring-2 ring-indigo-500/30"
                        : memCount > 0 || rems.length > 0
                        ? "border-indigo-200 bg-indigo-50/70 text-slate-900 hover:border-indigo-400 dark:border-indigo-500/40 dark:bg-slate-800 dark:text-white"
                        : "border-slate-200/80 bg-white text-slate-800 hover:border-indigo-300 dark:border-white/10 dark:bg-slate-900 dark:text-slate-200"
                    }`}
                  >
                    <span className="text-xs font-bold">{dayNum}</span>
                    <div className="space-y-1">
                      {memCount > 0 && (
                        <span
                          className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            active ? "bg-white/20 text-white" : "bg-lavender-100 text-navy-800"
                          }`}
                        >
                          <ImageIcon className="h-2.5 w-2.5" /> {memCount}
                        </span>
                      )}
                      {rems.length > 0 && (
                        <span
                          className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            active ? "bg-amber-400 text-navy-950" : "bg-amber-50 text-amber-800"
                          }`}
                        >
                          <Bell className="h-2.5 w-2.5" /> {rems.length}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-4">
            <div className="vault-card p-5">
              <h3 className="text-base font-bold text-navy-900">
                {selectedDay ? formatDate(selectedDay) : "All Month Highlights"}
              </h3>

              {selectedDay && (
                <div className="mt-4 space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Reminders</p>
                  {selectedReminders.length === 0 ? (
                    <p className="text-xs text-slate-500">No reminders on this day.</p>
                  ) : (
                    selectedReminders.map((r) => (
                      <div key={r.id} className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs">
                        <p className="font-bold text-navy-900">{r.title}</p>
                        <p className="text-slate-600">
                          {r.category} · {r.recurrence} {r.remind_time ? `· ${r.remind_time}` : ""}
                        </p>
                      </div>
                    ))
                  )}
                  <Link to="/reminders" className="inline-block text-xs font-semibold text-lavender-600 hover:underline">
                    Manage Reminders →
                  </Link>
                </div>
              )}
            </div>

            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {selectedDay ? `Memories on ${formatDate(selectedDay)}` : "Recent Memories"}
              </h4>
              {loading ? (
                <LoadingSpinner label="Loading day..." />
              ) : dayMemories.length === 0 ? (
                <EmptyState
                  icon={ImageIcon}
                  title="No memories on this date"
                  description="Select another highlighted date or add a new memory for this day."
                />
              ) : (
                dayMemories.slice(0, 6).map((mem) => <MemoryCard key={mem.id} memory={mem} />)
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
