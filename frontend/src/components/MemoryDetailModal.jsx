import { useState } from "react";
import { Calendar, Download, Lock, MapPin, Share2, Sparkles, X } from "lucide-react";
import { apiRequest, formatBytes } from "../api/client";

export default function MemoryDetailModal({ memory, onClose, onUpdated, onShare }) {
  const [summarizing, setSummarizing] = useState(false);

  if (!memory) return null;

  const handleSummarize = async () => {
    setSummarizing(true);
    try {
      const updated = await apiRequest(`/memories/${memory.id}/ai-summarize/`, { method: "POST" });
      onUpdated?.(updated);
    } catch {
      // handled silently
    } finally {
      setSummarizing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-indigo-500/20 px-2.5 py-0.5 text-xs font-semibold uppercase text-indigo-300">
                {memory.memory_type}
              </span>
              {memory.collection_name && (
                <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-xs text-slate-300">
                  {memory.collection_name}
                </span>
              )}
              {memory.mood && (
                <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs text-amber-300">
                  Mood: {memory.mood}
                </span>
              )}
              {memory.is_encrypted && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs text-emerald-300">
                  <Lock className="h-3 w-3" /> Encrypted
                </span>
              )}
            </div>
            <h2 className="mt-2 text-2xl font-bold text-white">{memory.title}</h2>
            <div className="mt-1 flex flex-wrap items-center gap-4 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" /> {memory.captured_date}
              </span>
              {memory.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" /> {memory.location}
                </span>
              )}
              {memory.file_size_bytes > 0 && <span>{formatBytes(memory.file_size_bytes)}</span>}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => onShare?.(memory)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              <Share2 className="h-3.5 w-3.5 text-indigo-400" />
              Share
            </button>
            <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Media Viewer */}
        {memory.file_url && memory.memory_type === "photo" && (
          <img
            src={memory.file_url}
            alt={memory.title}
            className="mb-4 max-h-96 w-full rounded-xl border border-slate-800 object-contain bg-slate-950"
          />
        )}
        {memory.file_url && memory.memory_type === "video" && (
          <video controls src={memory.file_url} className="mb-4 max-h-96 w-full rounded-xl bg-black" />
        )}
        {memory.file_url && memory.memory_type === "voice" && (
          <div className="mb-4 rounded-xl border border-slate-800 bg-slate-950 p-4">
            <audio controls src={memory.file_url} className="w-full" />
          </div>
        )}
        {memory.file_url && memory.memory_type === "document" && (
          <div className="mb-4 flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950 p-3.5">
            <span className="text-sm text-slate-200">{memory.original_filename || "Uploaded Document"}</span>
            <a
              href={memory.file_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
            >
              <Download className="h-3.5 w-3.5" /> Open / Download
            </a>
          </div>
        )}

        {memory.description && (
          <p className="mb-4 text-sm text-slate-300 leading-relaxed">{memory.description}</p>
        )}

        {memory.content_text && (
          <div className="mb-4 rounded-xl border border-slate-800 bg-slate-950/70 p-4">
            <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
              {memory.memory_type === "diary" ? "Diary Entry" : "Personal Note"}
            </h4>
            <p className="whitespace-pre-wrap text-sm text-slate-200 leading-relaxed">{memory.content_text}</p>
          </div>
        )}

        {/* AI Insights Box */}
        <div className="rounded-xl border border-violet-500/30 bg-violet-950/20 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-violet-300">
              <Sparkles className="h-4 w-4" /> AI Insights & Extraction
            </span>
            <button
              onClick={handleSummarize}
              disabled={summarizing}
              className="rounded-lg bg-violet-600/30 px-2.5 py-1 text-xs font-medium text-violet-200 hover:bg-violet-600/50 disabled:opacity-50"
            >
              {summarizing ? "Analyzing..." : "Re-run AI Summarize"}
            </button>
          </div>

          {memory.ai_caption && (
            <div>
              <p className="text-[11px] font-medium text-slate-400">Automatic Image Description</p>
              <p className="text-sm text-slate-200">{memory.ai_caption}</p>
            </div>
          )}

          {memory.ai_summary && (
            <div>
              <p className="text-[11px] font-medium text-slate-400">NLP Summary</p>
              <p className="text-sm text-slate-200">{memory.ai_summary}</p>
            </div>
          )}

          {memory.ocr_text && (
            <div>
              <p className="text-[11px] font-medium text-slate-400">OCR Extracted Text</p>
              <p className="max-h-36 overflow-y-auto whitespace-pre-wrap rounded-lg bg-slate-950/80 p-2.5 text-xs text-slate-300">
                {memory.ocr_text}
              </p>
            </div>
          )}

          {(memory.tag_names?.length > 0 || memory.ai_suggested_tags?.length > 0) && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {memory.tag_names?.map((t) => (
                <span key={t} className="rounded-md bg-slate-800 px-2 py-0.5 text-xs text-slate-200">
                  #{t}
                </span>
              ))}
              {memory.ai_suggested_tags
                ?.filter((t) => !memory.tag_names?.includes(t))
                .map((t) => (
                  <span key={`ai-${t}`} className="rounded-md border border-violet-500/30 bg-violet-500/10 px-2 py-0.5 text-xs text-violet-300">
                    AI: #{t}
                  </span>
                ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
