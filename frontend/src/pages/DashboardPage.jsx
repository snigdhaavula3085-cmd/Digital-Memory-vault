import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Bell,
  BookOpen,
  FileText,
  Film,
  HardDrive,
  History,
  Image as ImageIcon,
  Mic,
  Sparkles,
} from "lucide-react";
import { apiRequest, formatBytes } from "../api/client";
import ActivityChart from "../components/ActivityChart";
import MemoryCard from "../components/MemoryCard";

export default function DashboardPage({ onOpenMemory, onShareMemory, refreshKey }) {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = () => {
    setLoading(true);
    apiRequest("/dashboard/")
      .then(setStats)
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadDashboard();
  }, [refreshKey]);

  if (loading || !stats) {
    return <div className="py-12 text-center text-sm text-slate-400">Loading your personal memory dashboard...</div>;
  }

  const storagePct = Math.min(100, Math.round((stats.storage_used_bytes / Math.max(stats.storage_quota_bytes, 1)) * 100));

  const statCards = [
    { label: "Total Memories", value: stats.total_memories, icon: Sparkles, accent: "text-indigo-400 bg-indigo-500/15" },
    { label: "Photographs", value: stats.type_counts.photo, icon: ImageIcon, accent: "text-sky-400 bg-sky-500/15" },
    { label: "Videos & Voice", value: stats.type_counts.video + stats.type_counts.voice, icon: Film, accent: "text-purple-400 bg-purple-500/15" },
    { label: "Notes & Diaries", value: stats.type_counts.note + stats.type_counts.diary, icon: BookOpen, accent: "text-rose-400 bg-rose-500/15" },
    { label: "Documents", value: stats.type_counts.document, icon: FileText, accent: "text-amber-400 bg-amber-500/15" },
    { label: "Voice Memos", value: stats.type_counts.voice, icon: Mic, accent: "text-emerald-400 bg-emerald-500/15" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">Your Memory Sanctuary</h2>
          <p className="text-sm text-slate-400">Overview of your preserved moments, storage, and flashbacks</p>
        </div>

        <div className="flex items-center gap-3">
          {stats.on_this_day_count > 0 && (
            <Link
              to="/rewind"
              className="inline-flex items-center gap-2 rounded-xl border border-violet-500/40 bg-violet-500/15 px-4 py-2 text-xs font-semibold text-violet-200 hover:bg-violet-500/25"
            >
              <History className="h-4 w-4 text-violet-300" />
              {stats.on_this_day_count} On This Day Flashback{stats.on_this_day_count > 1 ? "s" : ""}
            </Link>
          )}
          <Link
            to="/reminders"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
          >
            <Bell className="h-4 w-4 text-amber-400" />
            {stats.upcoming_reminders} Active Reminders
          </Link>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {statCards.map(({ label, value, icon: Icon, accent }) => (
          <div key={label} className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
            <div className={`mb-3 inline-flex rounded-xl p-2 ${accent}`}>
              <Icon className="h-4 w-4" />
            </div>
            <p className="text-2xl font-bold text-white">{value}</p>
            <p className="text-xs text-slate-400">{label}</p>
          </div>
        ))}
      </div>

      {/* Chart + Storage + Favorite Collections */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <ActivityChart data={stats.monthly_activity} />
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
            <div className="mb-2 flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm font-semibold text-white">
                <HardDrive className="h-4 w-4 text-indigo-400" /> Storage Usage
              </span>
              <span className="text-xs text-slate-400">{storagePct}%</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                style={{ width: `${Math.max(storagePct, 2)}%` }}
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500"
              />
            </div>
            <p className="mt-2 text-xs text-slate-400">
              {formatBytes(stats.storage_used_bytes)} used of {formatBytes(stats.storage_quota_bytes)}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Favorite Collections</h3>
              <Link to="/collections" className="text-xs text-indigo-400 hover:underline">
                View all
              </Link>
            </div>
            <div className="space-y-2">
              {stats.favorite_collections.map((col) => (
                <Link
                  key={col.id}
                  to={`/vault?collection=${col.id}`}
                  className="flex items-center justify-between rounded-xl border border-slate-800/80 bg-slate-950/60 px-3 py-2 text-xs hover:border-indigo-500/40"
                >
                  <span className="flex items-center gap-2 font-medium text-slate-200">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: col.color }} />
                    {col.name}
                  </span>
                  <span className="text-slate-400">{col.memory_count}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Recently Added */}
      <div>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-white">Recently Preserved Memories</h3>
          <Link to="/vault" className="text-xs font-medium text-indigo-400 hover:underline">
            Explore full vault →
          </Link>
        </div>

        {stats.recent_memories.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-800 p-10 text-center text-sm text-slate-400">
            No memories yet. Click &ldquo;Preserve Memory&rdquo; to save your first photo, voice note, diary, or document.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {stats.recent_memories.map((mem) => (
              <MemoryCard
                key={mem.id}
                memory={mem}
                onOpen={onOpenMemory}
                onShare={onShareMemory}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
