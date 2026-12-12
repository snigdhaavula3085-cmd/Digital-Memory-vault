import {
  ArrowRight,
  Bell,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Film,
  FolderHeart,
  HardDrive,
  Heart,
  History,
  Image as ImageIcon,
  MapPin,
  Plus,
  Sparkles,
  UploadCloud,
  Vault,
} from "lucide-react";
import { DragEvent, FormEvent, useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { MonthlyUploadsChart } from "../components/charts/AnalyticsCharts";
import { EmptyState } from "../components/common/EmptyState";
import { LoadingSpinner } from "../components/common/LoadingSpinner";
import { StatCard } from "../components/common/StatCard";
import { MemoryCard } from "../components/memories/MemoryCard";
import { ShareModal } from "../components/memories/ShareModal";
import { useAuth } from "../hooks/useAuth";
import { useToast } from "../hooks/useToast";
import { analyticsService } from "../services/analyticsService";
import { extractErrorMessage } from "../services/api";
import { memoryService } from "../services/memoryService";
import { notificationService } from "../services/notificationService";
import { AnalyticsOverview, Memory, MemoryType } from "../types";
import { formatBytes, formatDate, formatRelativeTime } from "../utils/format";

export function DashboardPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [mediaGallery, setMediaGallery] = useState<Memory[]>([]);
  const [loading, setLoading] = useState(true);
  const [shareMemory, setShareMemory] = useState<Memory | null>(null);

  // Drag & Drop Quick Upload state
  const [quickTitle, setQuickTitle] = useState("");
  const [quickType, setQuickType] = useState<MemoryType>("photo");
  const [quickDate, setQuickDate] = useState("");
  const [quickFile, setQuickFile] = useState<File | null>(null);
  const [quickNotes, setQuickNotes] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [dash, photosRes, videosRes] = await Promise.all([
        analyticsService.getDashboard(),
        memoryService.list({ type: "photo", archived: "false" }),
        memoryService.list({ type: "video", archived: "false" }),
      ]);
      setData(dash);
      const combinedMedia = [...(photosRes.results || []), ...(videosRes.results || [])]
        .filter((m) => Boolean(m.file_url))
        .slice(0, 6);
      setMediaGallery(combinedMedia);
    } catch (err) {
      showToast(extractErrorMessage(err, "Unable to load dashboard."), "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleToggleFav = async (mem: Memory) => {
    try {
      await memoryService.toggleFavorite(mem.id);
      load();
    } catch (err) {
      showToast(extractErrorMessage(err, "Failed to update favorite."), "error");
    }
  };

  const detectTypeFromFile = (file: File): MemoryType => {
    if (file.type.startsWith("image/")) return "photo";
    if (file.type.startsWith("video/")) return "video";
    if (file.type.startsWith("audio/")) return "audio";
    return "document";
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) {
      setQuickFile(dropped);
      setQuickType(detectTypeFromFile(dropped));
      if (!quickTitle) {
        setQuickTitle(dropped.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "));
      }
    }
  };

  const handleQuickUpload = async (e: FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("title", quickTitle.trim());
      fd.append("memory_type", quickType);
      if (quickDate) fd.append("captured_date", quickDate);
      if (quickNotes.trim()) fd.append("content_text", quickNotes.trim());
      if (quickFile) fd.append("file", quickFile);

      await memoryService.create(fd);
      setQuickTitle("");
      setQuickDate("");
      setQuickFile(null);
      setQuickNotes("");
      showToast("Memory uploaded and enriched with AI!", "success");
      load();
    } catch (err) {
      showToast(extractErrorMessage(err, "Quick upload failed."), "error");
    } finally {
      setUploading(false);
    }
  };

  if (loading || !data) return <LoadingSpinner label="Preparing your personal memory dashboard..." />;

  const quotaPct = Math.min(100, Math.round((data.storage_used_bytes / Math.max(data.storage_quota_bytes, 1)) * 100));
  const photosAndVideos = (data.type_counts.photo || 0) + (data.type_counts.video || 0);
  const recentNotifs = data.recent_notifications || [];
  const todayLabel = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  return (
    <div className="space-y-8">
      {/* Editorial SaaS Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-indigo-200/70 bg-gradient-to-br from-indigo-600 via-violet-600 to-slate-900 p-7 text-white shadow-soft dark:border-white/10">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-fuchsia-400/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 left-1/3 h-56 w-56 rounded-full bg-sky-400/20 blur-3xl" />

        <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="space-y-2.5">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold backdrop-blur-md">
              <Calendar className="h-3.5 w-3.5 text-indigo-200" />
              <span>{todayLabel}</span>
            </div>
            <h1 className="font-serif text-3xl font-bold tracking-tight sm:text-4xl">
              Welcome back, {user?.first_name || user?.username}
            </h1>
            <p className="max-w-xl text-sm text-indigo-100/90">
              Your private AI vault holds{" "}
              <span className="font-bold text-white">{data.total_memories} memories</span> across{" "}
              <span className="font-bold text-white">{data.total_collections} collections</span>.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:min-w-[280px]">
            <div className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-md">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="inline-flex items-center gap-1.5 text-indigo-100">
                  <HardDrive className="h-3.5 w-3.5" /> Vault Storage
                </span>
                <span>{quotaPct}% used</span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/20">
                <div
                  style={{ width: `${Math.max(quotaPct, 3)}%` }}
                  className="h-full rounded-full bg-gradient-to-r from-emerald-300 to-sky-300"
                />
              </div>
              <p className="mt-1.5 text-[11px] text-indigo-100/80">
                {formatBytes(data.storage_used_bytes)} of {formatBytes(data.storage_quota_bytes)}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Link
                to="/add-memory"
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-slate-900 shadow-sm transition hover:bg-indigo-50"
              >
                <Plus className="h-4 w-4" /> Full Studio
              </Link>
              <Link
                to="/on-this-day"
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-4 py-2 text-xs font-bold text-white backdrop-blur-md transition hover:bg-white/20"
              >
                <History className="h-4 w-4" /> Rewind ({data.on_this_day_count})
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 4 Premium KPI Stat Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Memories"
          value={data.total_memories}
          sublabel={`${data.total_collections} albums · ${data.archived_count} archived`}
          icon={Vault}
          to="/memories"
          gradientClass="from-indigo-500/15 via-indigo-500/5 to-transparent"
          iconBgClass="bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-500/30"
        />
        <StatCard
          label="Photos & Videos"
          value={photosAndVideos}
          sublabel={`${data.type_counts.photo || 0} photos · ${data.type_counts.video || 0} videos`}
          icon={Film}
          to="/memories"
          gradientClass="from-sky-500/15 via-cyan-500/5 to-transparent"
          iconBgClass="bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-md shadow-sky-500/25"
        />
        <StatCard
          label="Favorite Memories"
          value={data.favorites_count}
          sublabel="Starred moments"
          icon={Heart}
          to="/favorites"
          gradientClass="from-rose-500/15 via-pink-500/5 to-transparent"
          iconBgClass="bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-md shadow-rose-500/25"
        />
        <StatCard
          label="Upcoming Reminders"
          value={data.upcoming_reminders}
          sublabel={`${data.unread_notifications} unread alerts`}
          icon={CalendarClock}
          to="/reminders"
          gradientClass="from-amber-500/15 via-orange-500/5 to-transparent"
          iconBgClass="bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-md shadow-amber-500/25"
        />
      </section>

      {/* Redesigned Memory Rewind – On This Day */}
      <section className="vault-card overflow-hidden p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500/15 to-fuchsia-500/15 text-violet-600 ring-1 ring-violet-300/50 dark:text-violet-300 dark:ring-violet-500/30">
              <History className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
                Memory Rewind · On This Day
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Rediscover moments captured on this calendar day in previous years
              </p>
            </div>
          </div>
          <Link
            to="/on-this-day"
            className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3.5 py-1.5 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100 dark:bg-indigo-500/15 dark:text-indigo-300"
          >
            Open Full Rewind <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {data.on_this_day_preview.length === 0 ? (
          <div className="mt-5 rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center dark:border-white/10 dark:bg-white/[0.02]">
            <History className="mx-auto mb-2.5 h-8 w-8 text-indigo-400" />
            <p className="text-sm font-bold text-slate-800 dark:text-white">No flashbacks matching today’s date yet</p>
            <p className="mx-auto mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
              Upload a photo with EXIF capture metadata or select a past date (1, 3, or 5 years ago) to unlock automatic flashcards here.
            </p>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {data.on_this_day_preview.map((mem) => {
              const years = new Date().getFullYear() - new Date(`${mem.captured_date}T00:00:00`).getFullYear();
              const hasPhoto = mem.memory_type === "photo" && Boolean(mem.file_url);
              return (
                <div
                  key={mem.id}
                  className="group relative flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-soft dark:border-white/[0.08] dark:bg-slate-900"
                >
                  <Link to={`/memories/${mem.id}`} className="flex flex-1 flex-col">
                    {hasPhoto ? (
                      <div className="relative h-48 w-full overflow-hidden bg-slate-100 dark:bg-slate-950">
                        <img
                          src={mem.file_url!}
                          alt={mem.title}
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/15 to-transparent" />
                        <span className="absolute left-3 top-3 rounded-full bg-slate-950/75 px-3 py-1 text-[11px] font-extrabold text-white backdrop-blur-md ring-1 ring-white/20">
                          {years === 1 ? "1 Year Ago" : `${years} Years Ago`}
                        </span>
                        <div className="absolute bottom-3 left-3 right-3 text-white">
                          <h3 className="line-clamp-1 text-sm font-bold">{mem.title}</h3>
                          <div className="mt-0.5 flex items-center gap-3 text-[11px] text-slate-200">
                            <span>{formatDate(mem.captured_date)}</span>
                            {mem.location && (
                              <span className="inline-flex items-center gap-1 truncate">
                                <MapPin className="h-3 w-3" /> {mem.location}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="relative flex h-28 flex-col justify-between bg-gradient-to-br from-indigo-50 via-violet-50 to-fuchsia-50 p-3.5 dark:from-indigo-950/60 dark:via-violet-950/50 dark:to-slate-900">
                          <span className="inline-flex w-fit rounded-full bg-indigo-600 px-3 py-1 text-[11px] font-extrabold text-white shadow-sm">
                            {years === 1 ? "1 Year Ago" : `${years} Years Ago`}
                          </span>
                          <p className="line-clamp-2 pr-8 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                            {mem.ai_summary || mem.content_text || mem.description || mem.title}
                          </p>
                        </div>
                        <div className="flex-1 bg-white p-3.5 dark:bg-slate-900">
                          <h3 className="line-clamp-1 text-sm font-bold text-slate-900 group-hover:text-indigo-600 dark:text-white dark:group-hover:text-indigo-400">
                            {mem.title}
                          </h3>
                          <div className="mt-1 flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                            <span>{formatDate(mem.captured_date)}</span>
                            {mem.location && (
                              <span className="inline-flex items-center gap-1 truncate">
                                <MapPin className="h-3 w-3 text-indigo-500" /> {mem.location}
                              </span>
                            )}
                          </div>
                        </div>
                      </>
                    )}
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleToggleFav(mem)}
                    title="Toggle Favorite"
                    className={`absolute right-3 top-3 rounded-full p-2 backdrop-blur-md transition ${
                      mem.is_favorite
                        ? "bg-rose-500 text-white shadow-sm"
                        : "bg-slate-950/50 text-white/90 hover:bg-rose-500"
                    }`}
                  >
                    <Heart className={`h-3.5 w-3.5 ${mem.is_favorite ? "fill-current" : ""}`} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Drag-and-Drop Quick Upload + Premium Recent Notifications */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Modern Drag-and-Drop Quick Upload */}
        <form onSubmit={handleQuickUpload} className="vault-card flex flex-col justify-between space-y-4 p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900 dark:text-white">
                <UploadCloud className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                Quick Upload
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Drag and drop media or jot down a quick memory
              </p>
            </div>
            <Link to="/add-memory" className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400">
              Full Studio →
            </Link>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`rounded-2xl border-2 border-dashed p-5 text-center transition-all ${
              isDragging
                ? "border-indigo-500 bg-indigo-50/80 scale-[1.01] dark:bg-indigo-500/15"
                : "border-slate-200 bg-slate-50/70 hover:border-indigo-300 dark:border-white/10 dark:bg-white/[0.02]"
            }`}
          >
            <UploadCloud className="mx-auto h-8 w-8 text-indigo-500" />
            <p className="mt-2 text-xs font-bold text-slate-800 dark:text-slate-200">
              {quickFile ? quickFile.name : "Drag & drop photo, video, audio, or PDF here"}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">or choose a file from your device</p>
            <label className="btn-secondary mt-3 cursor-pointer py-1.5 text-xs">
              Select File
              <input
                type="file"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0] || null;
                  setQuickFile(f);
                  if (f) {
                    setQuickType(detectTypeFromFile(f));
                    if (!quickTitle) setQuickTitle(f.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "));
                  }
                }}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input
              type="text"
              required
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              placeholder="Memory title *"
              className="input-field sm:col-span-3"
            />
            <select
              value={quickType}
              onChange={(e) => setQuickType(e.target.value as MemoryType)}
              className="input-field py-2 text-xs"
            >
              <option value="photo">Photo</option>
              <option value="video">Video</option>
              <option value="audio">Audio</option>
              <option value="document">Document</option>
              <option value="diary">Diary</option>
              <option value="note">Note</option>
            </select>
            <input
              type="date"
              value={quickDate}
              onChange={(e) => setQuickDate(e.target.value)}
              title="Optional original capture date"
              className="input-field py-2 text-xs sm:col-span-2"
            />
          </div>

          {(quickType === "diary" || quickType === "note") && (
            <textarea
              rows={2}
              value={quickNotes}
              onChange={(e) => setQuickNotes(e.target.value)}
              placeholder="Write your reflection or note..."
              className="input-field text-xs"
            />
          )}

          <button type="submit" disabled={uploading} className="btn-primary w-full">
            <Sparkles className="h-4 w-4" />
            {uploading ? "Uploading & Enriching with AI..." : "Preserve in Vault"}
          </button>
        </form>

        {/* Premium Recent Notifications */}
        <div className="vault-card flex flex-col justify-between p-6">
          <div>
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900 dark:text-white">
                  <Bell className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                  Recent Notifications
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Smart reminder alerts & On This Day flashback prompts
                </p>
              </div>
              <Link to="/reminders" className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400">
                Manage all →
              </Link>
            </div>

            {recentNotifs.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 py-12 text-center dark:border-white/10">
                <CheckCircle2 className="mx-auto mb-2 h-7 w-7 text-emerald-500" />
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">All caught up!</p>
                <p className="text-xs text-slate-500">No unread reminders or flashback alerts.</p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {recentNotifs.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={async () => {
                      if (!n.is_read) {
                        await notificationService.markRead(n.id);
                        load();
                      }
                    }}
                    className={`flex w-full items-start gap-3 rounded-2xl border p-3.5 text-left transition ${
                      n.is_read
                        ? "border-slate-200/70 bg-white hover:bg-slate-50 dark:border-white/[0.06] dark:bg-slate-900/60"
                        : "border-indigo-200 bg-indigo-50/60 hover:bg-indigo-50 dark:border-indigo-500/30 dark:bg-indigo-500/10"
                    }`}
                  >
                    <div
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                        n.kind === "on_this_day"
                          ? "bg-violet-100 text-violet-600 dark:bg-violet-500/20 dark:text-violet-300"
                          : "bg-amber-100 text-amber-600 dark:bg-amber-500/20 dark:text-amber-300"
                      }`}
                    >
                      {n.kind === "on_this_day" ? <Sparkles className="h-4 w-4" /> : <Bell className="h-4 w-4" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-bold text-slate-900 dark:text-white">{n.title}</span>
                        <span className="shrink-0 text-[11px] text-slate-400">{formatRelativeTime(n.created_at)}</span>
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-xs text-slate-600 dark:text-slate-400">{n.message}</p>
                    </div>
                    {!n.is_read && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-indigo-600" />}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Photo & Video Gallery */}
      <section className="vault-card p-6">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300">
              <ImageIcon className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">Photo & Video Gallery</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Visual highlights from your uploaded media</p>
            </div>
          </div>
          <Link to="/memories" className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400">
            View all media →
          </Link>
        </div>

        {mediaGallery.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center dark:border-white/10 dark:bg-white/[0.02]">
            <Film className="mx-auto mb-2 h-8 w-8 text-slate-400" />
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">No uploaded photos or videos yet</p>
            <p className="mt-1 text-xs text-slate-500">
              Drag and drop a photo or video above to build your visual gallery.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-6">
            {mediaGallery.map((media) => (
              <Link
                key={media.id}
                to={`/memories/${media.id}`}
                className="group relative aspect-square overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-100 dark:border-white/10 dark:bg-slate-950"
              >
                {media.memory_type === "photo" && media.file_url ? (
                  <img
                    src={media.file_url}
                    alt={media.title}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center bg-slate-900 text-white">
                    <Film className="h-7 w-7 text-indigo-300" />
                    <span className="mt-1 text-[10px] font-semibold">Video</span>
                  </div>
                )}
                <div className="absolute inset-0 flex items-end bg-gradient-to-t from-slate-950/75 via-transparent to-transparent p-2.5 opacity-0 transition group-hover:opacity-100">
                  <p className="line-clamp-1 text-[11px] font-bold text-white">{media.title}</p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Activity Chart + Vault Format Breakdown */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="vault-card p-6 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white">Monthly Memory Activity</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Uploads vs original capture dates over the last 12 months
              </p>
            </div>
            <Link to="/analytics" className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400">
              Full Analytics →
            </Link>
          </div>
          <MonthlyUploadsChart data={data.monthly_uploads} />
        </div>

        <div className="vault-card flex flex-col justify-between p-6">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">Vault Breakdown</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Live counts by memory format</p>
            <div className="mt-4 space-y-2.5">
              {[
                { label: "Photographs", value: data.type_counts.photo || 0, color: "bg-indigo-500" },
                { label: "Videos", value: data.type_counts.video || 0, color: "bg-sky-500" },
                { label: "Audio Recordings", value: data.type_counts.audio || 0, color: "bg-violet-500" },
                { label: "PDFs & Documents", value: data.type_counts.document || 0, color: "bg-amber-500" },
                { label: "Diary Entries", value: data.type_counts.diary || 0, color: "bg-rose-500" },
                { label: "Personal Notes", value: data.type_counts.note || 0, color: "bg-emerald-500" },
              ].map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2 text-xs dark:border-white/[0.06] dark:bg-white/[0.03]"
                >
                  <span className="flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-200">
                    <span className={`h-2 w-2 rounded-full ${row.color}`} />
                    {row.label}
                  </span>
                  <span className="font-bold tabular-nums text-slate-900 dark:text-white">{row.value}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-5 border-t border-slate-100 pt-4 dark:border-white/[0.06]">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <FolderHeart className="h-4 w-4 text-indigo-500" /> {data.total_collections} Collections
              </span>
              <Link to="/calendar" className="text-indigo-600 hover:underline dark:text-indigo-400">
                Calendar View →
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Memories */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">Recent Memories</h2>
          <Link to="/memories" className="text-xs font-bold text-indigo-600 hover:underline dark:text-indigo-400">
            Browse all memories →
          </Link>
        </div>

        {data.recent_memories.length === 0 ? (
          <EmptyState
            icon={Plus}
            title="Your memory vault is empty"
            description="Upload your first photograph, voice recording, PDF, or encrypted diary entry to get started."
            action={
              <Link to="/add-memory" className="btn-primary">
                <Plus className="h-4 w-4" /> Add Your First Memory
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {data.recent_memories.map((mem) => (
              <MemoryCard
                key={mem.id}
                memory={mem}
                onToggleFavorite={handleToggleFav}
                onShare={setShareMemory}
              />
            ))}
          </div>
        )}
      </section>

      <ShareModal memory={shareMemory} onClose={() => setShareMemory(null)} />
    </div>
  );
}
