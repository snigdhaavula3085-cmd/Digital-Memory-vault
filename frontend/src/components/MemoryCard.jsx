import {
  Archive,
  BookOpen,
  Calendar,
  FileText,
  Film,
  Heart,
  Image as ImageIcon,
  Lock,
  MapPin,
  Mic,
  RotateCcw,
  Share2,
  Sparkles,
  StickyNote,
  Trash2,
} from "lucide-react";

const TYPE_META = {
  photo: { label: "Photo", icon: ImageIcon, badge: "bg-sky-500/15 text-sky-300 border-sky-500/30" },
  video: { label: "Video", icon: Film, badge: "bg-purple-500/15 text-purple-300 border-purple-500/30" },
  voice: { label: "Voice", icon: Mic, badge: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" },
  diary: { label: "Diary", icon: BookOpen, badge: "bg-rose-500/15 text-rose-300 border-rose-500/30" },
  note: { label: "Note", icon: StickyNote, badge: "bg-amber-500/15 text-amber-300 border-amber-500/30" },
  document: { label: "Document", icon: FileText, badge: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30" },
};

export default function MemoryCard({
  memory,
  onOpen,
  onToggleFavorite,
  onToggleArchive,
  onShare,
  onDelete,
  onRestore,
}) {
  const meta = TYPE_META[memory.memory_type] || TYPE_META.note;
  const Icon = meta.icon;

  return (
    <div
      onClick={() => onOpen?.(memory)}
      className="group relative flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/75 p-4 transition hover:border-indigo-500/50 hover:bg-slate-900 cursor-pointer"
    >
      <div>
        {/* Media Preview */}
        {memory.memory_type === "photo" && memory.file_url && (
          <div className="mb-3 h-40 w-full overflow-hidden rounded-xl bg-slate-950 border border-slate-800">
            <img
              src={memory.file_url}
              alt={memory.title}
              className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
            />
          </div>
        )}

        <div className="mb-2 flex items-center justify-between gap-2">
          <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${meta.badge}`}>
            <Icon className="h-3.5 w-3.5" />
            {meta.label}
          </span>

          <div className="flex items-center gap-1.5">
            {memory.is_encrypted && (
              <span title="Encrypted in vault" className="rounded-md bg-emerald-500/10 p-1 text-emerald-400">
                <Lock className="h-3.5 w-3.5" />
              </span>
            )}
            {memory.relevance_score !== undefined && (
              <span className="rounded-full bg-indigo-500/20 px-2 py-0.5 text-[11px] font-medium text-indigo-300">
                {Math.round(memory.relevance_score * 100)}% match
              </span>
            )}
          </div>
        </div>

        <h4 className="line-clamp-1 text-base font-semibold text-white group-hover:text-indigo-300 transition">
          {memory.title}
        </h4>

        <p className="mt-1.5 line-clamp-2 text-xs text-slate-400">
          {memory.ai_summary || memory.ai_caption || memory.description || memory.content_text || "No description provided."}
        </p>

        {memory.ai_summary && (
          <div className="mt-2 inline-flex items-center gap-1 text-[11px] text-violet-300">
            <Sparkles className="h-3 w-3" />
            AI Summary Ready
          </div>
        )}
      </div>

      <div className="mt-4 pt-3 border-t border-slate-800/80">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          <span className="inline-flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5 text-slate-500" />
            {memory.captured_date}
          </span>
          {memory.location && (
            <span className="inline-flex items-center gap-1 truncate max-w-[140px]">
              <MapPin className="h-3.5 w-3.5 text-slate-500" />
              {memory.location}
            </span>
          )}
        </div>

        {(memory.collection_name || memory.tag_names?.length > 0) && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {memory.collection_name && (
              <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-300">
                {memory.collection_name}
              </span>
            )}
            {memory.tag_names?.slice(0, 3).map((tag) => (
              <span key={tag} className="rounded-md bg-slate-800/60 px-2 py-0.5 text-[11px] text-slate-400">
                #{tag}
              </span>
            ))}
          </div>
        )}

        {/* Quick Actions */}
        <div
          className="mt-3 flex items-center justify-end gap-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          {!memory.is_deleted ? (
            <>
              <button
                type="button"
                onClick={() => onToggleFavorite?.(memory)}
                title={memory.is_favorite ? "Remove favorite" : "Add to favorites"}
                className={`rounded-lg p-1.5 transition ${
                  memory.is_favorite ? "bg-rose-500/20 text-rose-400" : "text-slate-400 hover:bg-slate-800 hover:text-white"
                }`}
              >
                <Heart className={`h-4 w-4 ${memory.is_favorite ? "fill-current" : ""}`} />
              </button>
              <button
                type="button"
                onClick={() => onShare?.(memory)}
                title="Create secure share link"
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-indigo-300"
              >
                <Share2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onToggleArchive?.(memory)}
                title={memory.is_archived ? "Unarchive" : "Archive"}
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-amber-300"
              >
                <Archive className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onDelete?.(memory)}
                title="Move to Trash"
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-rose-400"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onRestore?.(memory)}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-300 hover:bg-emerald-500/25"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Restore
              </button>
              <button
                type="button"
                onClick={() => onDelete?.(memory, true)}
                className="inline-flex items-center gap-1 rounded-lg bg-rose-500/15 px-2.5 py-1 text-xs font-medium text-rose-300 hover:bg-rose-500/25"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Forever
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
