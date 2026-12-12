import {
  Archive,
  ArrowLeft,
  Calendar,
  Camera,
  Download,
  Edit3,
  FileText,
  Heart,
  Lock,
  MapPin,
  Save,
  Share2,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ConfirmDialog } from "../components/common/ConfirmDialog";
import { LoadingSpinner } from "../components/common/LoadingSpinner";
import { ShareModal } from "../components/memories/ShareModal";
import { useToast } from "../hooks/useToast";
import { aiService } from "../services/aiService";
import { extractErrorMessage } from "../services/api";
import { collectionService } from "../services/collectionService";
import { memoryService } from "../services/memoryService";
import { Collection, Memory } from "../types";
import { formatBytes, formatDate, MEMORY_TYPE_META } from "../utils/format";

export function MemoryDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [memory, setMemory] = useState<Memory | null>(null);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [busyAI, setBusyAI] = useState<string | null>(null);

  const [form, setForm] = useState({
    title: "",
    description: "",
    content_text: "",
    captured_date: "",
    captured_time: "",
    location: "",
    category: "",
    mood: "",
    collection: "",
    tagsInput: "",
    ai_caption: "",
    ai_summary: "",
  });

  const syncForm = (m: Memory) => {
    setForm({
      title: m.title,
      description: m.description || "",
      content_text: m.content_text || "",
      captured_date: m.captured_date || "",
      captured_time: m.captured_time ? m.captured_time.slice(0, 5) : "",
      location: m.location || "",
      category: m.category || "",
      mood: m.mood || "",
      collection: m.collection ? String(m.collection) : "",
      tagsInput: (m.tag_names || []).join(", "),
      ai_caption: m.ai_caption || "",
      ai_summary: m.ai_summary || "",
    });
  };

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const [mem, cols] = await Promise.all([memoryService.get(id), collectionService.list()]);
      setMemory(mem);
      setCollections(cols);
      syncForm(mem);
    } catch (err) {
      showToast(extractErrorMessage(err, "Memory not found."), "error");
      navigate("/memories");
    } finally {
      setLoading(false);
    }
  }, [id, navigate, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSave = async () => {
    if (!memory) return;
    try {
      const updated = await memoryService.update(memory.id, {
        title: form.title,
        description: form.description,
        content_text: form.content_text,
        captured_date: form.captured_date,
        captured_time: form.captured_time || null,
        location: form.location,
        category: form.category,
        mood: form.mood,
        collection: form.collection ? Number(form.collection) : null,
        tags: form.tagsInput
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        ai_caption: form.ai_caption,
        ai_summary: form.ai_summary,
      });
      setMemory(updated);
      syncForm(updated);
      setEditing(false);
      showToast("Memory updated successfully.", "success");
    } catch (err) {
      showToast(extractErrorMessage(err, "Failed to update memory."), "error");
    }
  };

  const handleRunSummarize = async () => {
    if (!memory) return;
    setBusyAI("summarize");
    try {
      const res = await aiService.summarizeMemory(memory.id);
      setMemory(res.memory);
      syncForm(res.memory);
      showToast("AI summary generated and saved.", "success");
    } catch (err) {
      showToast(extractErrorMessage(err, "Summarization failed."), "error");
    } finally {
      setBusyAI(null);
    }
  };

  const handleRunDescribe = async () => {
    if (!memory) return;
    setBusyAI("describe");
    try {
      const res = await aiService.describeImage(memory.id);
      setMemory(res.memory);
      syncForm(res.memory);
      showToast("AI image description updated.", "success");
    } catch (err) {
      showToast(extractErrorMessage(err, "Vision description failed."), "error");
    } finally {
      setBusyAI(null);
    }
  };

  const handleRunOCR = async () => {
    if (!memory) return;
    setBusyAI("ocr");
    try {
      const res = await aiService.extractOCR(memory.id);
      setMemory(res.memory);
      syncForm(res.memory);
      showToast(res.ocr_text ? "OCR text extracted." : "No readable text detected.", "info");
    } catch (err) {
      showToast(extractErrorMessage(err, "OCR failed."), "error");
    } finally {
      setBusyAI(null);
    }
  };

  const handleDelete = async () => {
    if (!memory) return;
    try {
      await memoryService.remove(memory.id, false);
      showToast("Memory moved to trash.", "info");
      navigate("/memories");
    } catch (err) {
      showToast(extractErrorMessage(err, "Delete failed."), "error");
    }
  };

  if (loading || !memory) return <LoadingSpinner label="Loading memory details..." />;

  const meta = MEMORY_TYPE_META[memory.memory_type] || MEMORY_TYPE_META.note;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/memories" className="btn-secondary text-xs">
          <ArrowLeft className="h-4 w-4" /> Back to My Memories
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={async () => {
              await memoryService.toggleFavorite(memory.id);
              load();
            }}
            className={`btn-secondary text-xs ${memory.is_favorite ? "border-rose-200 bg-rose-50 text-rose-600" : ""}`}
          >
            <Heart className={`h-4 w-4 ${memory.is_favorite ? "fill-current" : ""}`} />
            {memory.is_favorite ? "Favorited" : "Favorite"}
          </button>

          <button
            type="button"
            onClick={async () => {
              await memoryService.toggleArchive(memory.id);
              load();
            }}
            className="btn-secondary text-xs"
          >
            <Archive className="h-4 w-4" /> {memory.is_archived ? "Unarchive" : "Archive"}
          </button>

          <button type="button" onClick={() => setShareOpen(true)} className="btn-secondary text-xs">
            <Share2 className="h-4 w-4" /> Share
          </button>

          {memory.file_url && (
            <a
              href={memory.file_url}
              download={memory.original_filename || true}
              className="btn-secondary text-xs"
            >
              <Download className="h-4 w-4" /> Download
            </a>
          )}

          <button type="button" onClick={() => setEditing((e) => !e)} className="btn-lavender text-xs">
            <Edit3 className="h-4 w-4" /> {editing ? "Cancel Edit" : "Edit Memory"}
          </button>

          <button
            type="button"
            onClick={() => setConfirmDeleteOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700"
          >
            <Trash2 className="h-4 w-4" /> Delete
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Main Preview + Content */}
        <div className="space-y-6 lg:col-span-2">
          <div className="vault-card overflow-hidden">
            {memory.memory_type === "photo" && memory.file_url && (
              <img src={memory.file_url} alt={memory.title} className="max-h-[480px] w-full bg-navy-950 object-contain" />
            )}
            {memory.memory_type === "video" && memory.file_url && (
              <video controls src={memory.file_url} className="max-h-[480px] w-full bg-black" />
            )}
            {memory.memory_type === "audio" && memory.file_url && (
              <div className="bg-navy-900 p-6">
                <audio controls src={memory.file_url} className="w-full" />
              </div>
            )}
            {memory.memory_type === "document" && memory.file_url && (
              <div className="flex items-center justify-between bg-lavender-50 p-5">
                <div className="flex items-center gap-3">
                  <FileText className="h-7 w-7 text-navy-800" />
                  <div>
                    <p className="text-sm font-bold text-navy-900">{memory.original_filename || "Attached Document"}</p>
                    <p className="text-xs text-slate-500">{formatBytes(memory.file_size_bytes)}</p>
                  </div>
                </div>
                <a href={memory.file_url} target="_blank" rel="noreferrer" className="btn-primary text-xs">
                  Open File
                </a>
              </div>
            )}

            <div className="space-y-4 p-6">
              {editing ? (
                <div className="space-y-4">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-navy-800">Title</label>
                    <input
                      type="text"
                      value={form.title}
                      onChange={(e) => setForm({ ...form, title: e.target.value })}
                      className="input-field"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-navy-800">Capture Date</label>
                      <input
                        type="date"
                        value={form.captured_date}
                        onChange={(e) => setForm({ ...form, captured_date: e.target.value })}
                        className="input-field"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-navy-800">Capture Time</label>
                      <input
                        type="time"
                        value={form.captured_time}
                        onChange={(e) => setForm({ ...form, captured_time: e.target.value })}
                        className="input-field"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-navy-800">Category</label>
                      <input
                        type="text"
                        value={form.category}
                        onChange={(e) => setForm({ ...form, category: e.target.value })}
                        className="input-field"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-navy-800">Location</label>
                      <input
                        type="text"
                        value={form.location}
                        onChange={(e) => setForm({ ...form, location: e.target.value })}
                        className="input-field"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-navy-800">Collection</label>
                      <select
                        value={form.collection}
                        onChange={(e) => setForm({ ...form, collection: e.target.value })}
                        className="input-field"
                      >
                        <option value="">Uncategorized</option>
                        {collections.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-navy-800">Mood</label>
                      <input
                        type="text"
                        value={form.mood}
                        onChange={(e) => setForm({ ...form, mood: e.target.value })}
                        className="input-field"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-navy-800">Tags (comma separated)</label>
                    <input
                      type="text"
                      value={form.tagsInput}
                      onChange={(e) => setForm({ ...form, tagsInput: e.target.value })}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-navy-800">Description</label>
                    <textarea
                      rows={3}
                      value={form.description}
                      onChange={(e) => setForm({ ...form, description: e.target.value })}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-navy-800">Diary / Note Text</label>
                    <textarea
                      rows={5}
                      value={form.content_text}
                      onChange={(e) => setForm({ ...form, content_text: e.target.value })}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-navy-800">AI Image Description (Editable)</label>
                    <textarea
                      rows={2}
                      value={form.ai_caption}
                      onChange={(e) => setForm({ ...form, ai_caption: e.target.value })}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-navy-800">AI Summary (Editable)</label>
                    <textarea
                      rows={2}
                      value={form.ai_summary}
                      onChange={(e) => setForm({ ...form, ai_summary: e.target.value })}
                      className="input-field"
                    />
                  </div>
                  <button type="button" onClick={handleSave} className="btn-primary">
                    <Save className="h-4 w-4" /> Save Changes
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${meta.badgeClass}`}>
                      {meta.label}
                    </span>
                    {memory.is_encrypted && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-navy-900 px-3 py-1 text-xs font-semibold text-lavender-200">
                        <Lock className="h-3 w-3" /> Encrypted at Rest
                      </span>
                    )}
                    {memory.collection_name && (
                      <span
                        className="rounded-full px-3 py-1 text-xs font-semibold text-white"
                        style={{ backgroundColor: memory.collection_color || "#4f46e5" }}
                      >
                        {memory.collection_name}
                      </span>
                    )}
                  </div>

                  <h1 className="text-2xl font-extrabold text-navy-900">{memory.title}</h1>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-4 w-4 text-lavender-600" />
                      {formatDate(memory.captured_date)}
                      {memory.captured_time ? ` · ${memory.captured_time.slice(0, 5)}` : ""}
                    </span>
                    {memory.category && (
                      <span className="rounded-lg bg-lavender-100 px-2.5 py-1 font-semibold text-navy-800">
                        {memory.category}
                      </span>
                    )}
                    {memory.location && (
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-4 w-4 text-lavender-600" />
                        {memory.location}
                      </span>
                    )}
                    {memory.mood && <span className="rounded-lg bg-lavender-50 px-2.5 py-1 font-semibold text-navy-800">Mood: {memory.mood}</span>}
                  </div>

                  {memory.description && <p className="text-sm leading-relaxed text-slate-700">{memory.description}</p>}

                  {memory.content_text && (
                    <div className="rounded-2xl border border-lavender-200 bg-lavender-50/70 p-5 text-sm leading-relaxed text-navy-900 whitespace-pre-wrap">
                      {memory.content_text}
                    </div>
                  )}

                  {memory.tag_names?.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-2">
                      {memory.tag_names.map((tag) => (
                        <span key={tag} className="rounded-lg bg-lavender-100 px-2.5 py-1 text-xs font-semibold text-navy-800">
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>

        {/* AI Insights & EXIF Sidebar */}
        <div className="space-y-5">
          <div className="vault-card p-5">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900">
                <Sparkles className="h-4 w-4 text-lavender-600" /> AI Image Description
              </h2>
              {memory.file_url && memory.memory_type === "photo" && (
                <button
                  type="button"
                  onClick={handleRunDescribe}
                  disabled={busyAI === "describe"}
                  className="text-xs font-semibold text-lavender-600 hover:underline"
                >
                  {busyAI === "describe" ? "Generating..." : "Regenerate"}
                </button>
              )}
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              {memory.ai_caption || "No image description yet. Click Edit Memory to add one or Regenerate."}
            </p>
          </div>

          <div className="vault-card p-5">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900">
                <Sparkles className="h-4 w-4 text-lavender-600" /> AI Memory Summary
              </h2>
              <button
                type="button"
                onClick={handleRunSummarize}
                disabled={busyAI === "summarize"}
                className="text-xs font-semibold text-lavender-600 hover:underline"
              >
                {busyAI === "summarize" ? "Summarizing..." : "Summarize"}
              </button>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              {memory.ai_summary || "Click Summarize to generate a concise summary from your memory text."}
            </p>
          </div>

          <div className="vault-card p-5">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900">
                <FileText className="h-4 w-4 text-lavender-600" /> OCR Extracted Text
              </h2>
              {memory.file_url && (
                <button
                  type="button"
                  onClick={handleRunOCR}
                  disabled={busyAI === "ocr"}
                  className="text-xs font-semibold text-lavender-600 hover:underline"
                >
                  {busyAI === "ocr" ? "Extracting..." : "Run OCR"}
                </button>
              )}
            </div>
            <p className="mt-2 max-h-48 overflow-y-auto whitespace-pre-wrap text-xs leading-relaxed text-slate-600">
              {memory.ocr_text || "No OCR text extracted for this memory."}
            </p>
          </div>

          {memory.exif_metadata && Object.keys(memory.exif_metadata).length > 0 && (
            <div className="vault-card p-5">
              <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900">
                <Camera className="h-4 w-4 text-lavender-600" /> EXIF Metadata
              </h2>
              <dl className="mt-3 space-y-1.5 text-xs">
                {Object.entries(memory.exif_metadata).map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-2">
                    <dt className="font-medium text-slate-500">{k}</dt>
                    <dd className="font-semibold text-navy-900">{String(v)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>
      </div>

      <ShareModal memory={shareOpen ? memory : null} onClose={() => setShareOpen(false)} />
      <ConfirmDialog
        isOpen={confirmDeleteOpen}
        title="Move Memory to Trash?"
        message={`Are you sure you want to delete "${memory.title}"? You can restore it later from Trash.`}
        confirmLabel="Move to Trash"
        onConfirm={handleDelete}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
  );
}
