export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const val = bytes / Math.pow(1024, idx);
  return `${val.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

export function formatDate(isoDate?: string | null): string {
  if (!isoDate) return "";
  const d = new Date(isoDate.length === 10 ? `${isoDate}T00:00:00` : isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

export function formatRelativeTime(isoDateTime: string): string {
  const date = new Date(isoDateTime);
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return "Just now";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return formatDate(isoDateTime);
}

export const MEMORY_TYPE_META: Record<
  string,
  { label: string; badgeClass: string; accent: string }
> = {
  photo: { label: "Photo", badgeClass: "bg-lavender-100 text-navy-800 border-lavender-300", accent: "#6366f1" },
  video: { label: "Video", badgeClass: "bg-blue-50 text-blue-800 border-blue-200", accent: "#2563eb" },
  audio: { label: "Audio", badgeClass: "bg-purple-50 text-purple-800 border-purple-200", accent: "#9333ea" },
  document: { label: "Document", badgeClass: "bg-amber-50 text-amber-800 border-amber-200", accent: "#d97706" },
  diary: { label: "Diary", badgeClass: "bg-rose-50 text-rose-800 border-rose-200", accent: "#e11d48" },
  note: { label: "Note", badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200", accent: "#059669" },
};
