import { BarChart3, FolderHeart, HardDrive, Heart, History, Smile, Vault } from "lucide-react";
import { useEffect, useState } from "react";
import { CategoryPieChart, MonthlyUploadsChart, YearlyActivityChart } from "../components/charts/AnalyticsCharts";
import { LoadingSpinner } from "../components/common/LoadingSpinner";
import { StatCard } from "../components/common/StatCard";
import { useToast } from "../hooks/useToast";
import { analyticsService } from "../services/analyticsService";
import { extractErrorMessage } from "../services/api";
import { AnalyticsOverview } from "../types";
import { formatBytes } from "../utils/format";

export function AnalyticsPage() {
  const { showToast } = useToast();
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    analyticsService
      .getOverview()
      .then(setData)
      .catch((err) => showToast(extractErrorMessage(err, "Failed to load analytics."), "error"))
      .finally(() => setLoading(false));
  }, [showToast]);

  if (loading || !data) return <LoadingSpinner label="Computing real-time vault analytics..." />;

  const quotaPct = Math.min(100, Math.round((data.storage_used_bytes / Math.max(data.storage_quota_bytes, 1)) * 100));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-navy-900">Analytics Dashboard</h1>
        <p className="mt-1 text-sm text-slate-500">
          Real-time insights into your memory growth, categories, storage footprint, and emotional mood trends.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Memories" value={data.total_memories} sublabel={`${data.archived_count} archived`} icon={Vault} />
        <StatCard label="Favorites" value={data.favorites_count} sublabel={`${data.total_collections} collections`} icon={Heart} accentClass="bg-rose-50 text-rose-600" />
        <StatCard label="On This Day" value={data.on_this_day_count} sublabel={`${data.upcoming_reminders} active reminders`} icon={History} />
        <StatCard
          label="Storage Footprint"
          value={formatBytes(data.storage_used_bytes)}
          sublabel={`${quotaPct}% of ${formatBytes(data.storage_quota_bytes)}`}
          icon={HardDrive}
          accentClass="bg-blue-50 text-blue-700"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="vault-card p-6">
          <h2 className="mb-1 flex items-center gap-2 text-base font-bold text-navy-900">
            <BarChart3 className="h-4 w-4 text-lavender-600" /> Monthly Uploads vs Capture Dates
          </h2>
          <p className="mb-4 text-xs text-slate-500">Activity over the past 12 months</p>
          <MonthlyUploadsChart data={data.monthly_uploads} />
        </div>

        <div className="vault-card p-6">
          <h2 className="mb-1 text-base font-bold text-navy-900">Yearly Memory Distribution</h2>
          <p className="mb-4 text-xs text-slate-500">Memories grouped by original capture year</p>
          <YearlyActivityChart data={data.yearly_activity} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="vault-card p-6">
          <h2 className="mb-1 flex items-center gap-2 text-base font-bold text-navy-900">
            <FolderHeart className="h-4 w-4 text-lavender-600" /> Collection Breakdown
          </h2>
          <p className="mb-3 text-xs text-slate-500">Distribution across your albums</p>
          <CategoryPieChart data={data.category_breakdown} />
          <div className="mt-3 space-y-1.5">
            {data.category_breakdown.map((c) => (
              <div key={c.name} className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 font-medium text-navy-800">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: c.color }} />
                  {c.name}
                </span>
                <span className="font-bold text-navy-900">{c.count}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="vault-card p-6">
          <h2 className="mb-1 text-base font-bold text-navy-900">Storage by Media Format</h2>
          <p className="mb-4 text-xs text-slate-500">Disk & cloud usage per memory type</p>
          <div className="space-y-3">
            {Object.entries(data.type_counts).map(([type, count]) => {
              const size = data.storage_by_type?.[type] || 0;
              return (
                <div key={type} className="rounded-xl bg-lavender-50 px-3.5 py-2.5 text-xs dark:bg-slate-800">
                  <div className="flex items-center justify-between font-bold text-navy-900">
                    <span className="capitalize">{type}</span>
                    <span>
                      {count} items · {formatBytes(size)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="vault-card p-6">
          <h2 className="mb-1 flex items-center gap-2 text-base font-bold text-navy-900">
            <Smile className="h-4 w-4 text-lavender-600" /> Detected Moods
          </h2>
          <p className="mb-4 text-xs text-slate-500">Emotional tone across diaries & memories</p>
          {data.mood_distribution.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-400">Add diaries or notes to see mood trends.</p>
          ) : (
            <div className="space-y-2.5">
              {data.mood_distribution.map((m) => (
                <div key={m.mood} className="flex items-center justify-between rounded-xl border border-lavender-100 px-3.5 py-2.5 text-xs">
                  <span className="font-bold text-navy-900">{m.mood}</span>
                  <span className="rounded-full bg-lavender-100 px-2.5 py-0.5 font-bold text-navy-800">{m.count}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
