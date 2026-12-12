import {
  Archive,
  Calendar,
  EyeOff,
  FileText,
  Film,
  Heart,
  Image as ImageIcon,
  Lock,
  MapPin,
  Mic,
  Share2,
  Sparkles,
  StickyNote,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Memory } from "../../types";
import { formatDate, MEMORY_TYPE_META } from "../../utils/format";

function MemoryTypeIcon({ type }: { type: string }) {
  switch (type) {
    case "photo":
      return <ImageIcon className="h-3.5 w-3.5" />;
    case "video":
      return <Film className="h-3.5 w-3.5" />;
    case "audio":
      return <Mic className="h-3.5 w-3.5" />;
    case "document":
      return <FileText className="h-3.5 w-3.5" />;
    case "diary":
      return <Lock className="h-3.5 w-3.5" />;
    default:
      return <StickyNote className="h-3.5 w-3.5" />;
  }
}

export function MemoryCard({
  memory,
  onToggleFavorite,
  onToggleArchive,
  onToggleRewindHide,
  onShare,
  showRewindHide = false,
}: {
  memory: Memory;
  onToggleFavorite?: (memory: Memory) => void;
  onToggleArchive?: (memory: Memory) => void;
  onToggleRewindHide?: (memory: Memory) => void;
  onShare?: (memory: Memory) => void;
  showRewindHide?: boolean;
}) {
  const meta = MEMORY_TYPE_META[memory.memory_type] || MEMORY_TYPE_META.note;

  return (
    <div className="vault-card-hover group flex flex-col overflow-hidden">
      <Link
        to={`/memories/${memory.id}`}
        className="relative block aspect-[16/10] w-full overflow-hidden bg-slate-100 dark:bg-slate-950"
      >
        {memory.memory_type === "photo" && memory.file_url ? (
          <img
            src={memory.file_url}
            alt={memory.title}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : memory.memory_type === "video" && memory.file_url ? (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-slate-900 to-indigo-950 text-indigo-200">
            <Film className="h-10 w-10" />
            <span className="mt-2 text-xs font-semibold">Video Memory</span>
          </div>
        ) : (
          <div className="flex h-full w-full flex-col justify-between bg-gradient-to-br from-slate-50 via-indigo-50/40 to-violet-50/50 p-4 dark:from-slate-900 dark:via-indigo-950/30 dark:to-slate-950">
            <div className="flex items-center justify-between">
              <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}>
                <MemoryTypeIcon type={memory.memory_type} />
                {meta.label}
              </span>
              {memory.is_encrypted && (
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-900 px-2.5 py-0.5 text-[10px] font-semibold text-white dark:bg-white/10">
                  <Lock className="h-3 w-3" /> Encrypted
                </span>
              )}
            </div>
            <p className="line-clamp-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {memory.ai_summary || memory.content_text || memory.description || memory.ocr_text || "Open to view full memory."}
            </p>
          </div>
        )}

        {memory.memory_type === "photo" && memory.file_url && (
          <span
            className={`absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-md ${meta.badgeClass}`}
          >
            <MemoryTypeIcon type={memory.memory_type} />
            {meta.label}
          </span>
        )}

        {typeof memory.relevance_score === "number" && (
          <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-slate-950/85 px-2.5 py-1 text-[11px] font-bold text-indigo-200 backdrop-blur-md">
            <Sparkles className="h-3 w-3" />
            {Math.round(memory.relevance_score * 100)}% match
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <Link
          to={`/memories/${memory.id}`}
          className="line-clamp-1 text-base font-bold text-slate-900 transition group-hover:text-indigo-600 dark:text-white dark:group-hover:text-indigo-400"
        >
          {memory.title}
        </Link>

        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5 text-indigo-500" />
            {formatDate(memory.captured_date)}
          </span>
          {memory.location && (
            <span className="inline-flex items-center gap-1 truncate max-w-[140px]">
              <MapPin className="h-3.5 w-3.5 text-indigo-500" />
              {memory.location}
            </span>
          )}
          {memory.collection_name && (
            <span
              className="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
              style={{ backgroundColor: memory.collection_color || "#6366f1" }}
            >
              {memory.collection_name}
            </span>
          )}
        </div>

        {(memory.ai_caption || memory.description) && (
          <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            {memory.ai_caption || memory.description}
          </p>
        )}

        {memory.match_reasons && memory.match_reasons.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {memory.match_reasons.map((reason) => (
              <span
                key={reason}
                className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
              >
                {reason}
              </span>
            ))}
          </div>
        )}

        {memory.tag_names && memory.tag_names.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {memory.tag_names.slice(0, 4).map((tag) => (
              <span
                key={tag}
                className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-white/[0.06] dark:text-slate-300"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}

        <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-3 mt-4 dark:border-white/[0.06]">
          <Link
            to={`/memories/${memory.id}`}
            className="text-xs font-bold text-indigo-600 hover:underline dark:text-indigo-400"
          >
            View details →
          </Link>
          <div className="flex items-center gap-1">
            {onToggleFavorite && (
              <button
                type="button"
                onClick={() => onToggleFavorite(memory)}
                title={memory.is_favorite ? "Remove from favorites" : "Add to favorites"}
                className={`rounded-lg p-1.5 transition ${
                  memory.is_favorite
                    ? "bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400"
                    : "text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/[0.06]"
                }`}
              >
                <Heart className={`h-4 w-4 ${memory.is_favorite ? "fill-current" : ""}`} />
              </button>
            )}
            {showRewindHide && onToggleRewindHide && (
              <button
                type="button"
                onClick={() => onToggleRewindHide(memory)}
                title={memory.is_hidden_from_rewind ? "Show in On This Day" : "Hide from On This Day"}
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/[0.06]"
              >
                <EyeOff className="h-4 w-4" />
              </button>
            )}
            {onToggleArchive && (
              <button
                type="button"
                onClick={() => onToggleArchive(memory)}
                title={memory.is_archived ? "Unarchive" : "Archive"}
                className={`rounded-lg p-1.5 transition ${
                  memory.is_archived
                    ? "bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300"
                    : "text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/[0.06]"
                }`}
              >
                <Archive className="h-4 w-4" />
              </button>
            )}
            {onShare && (
              <button
                type="button"
                onClick={() => onShare(memory)}
                title="Share securely"
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/[0.06]"
              >
                <Share2 className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
