import {
  FileText,
  Film,
  Image as ImageIcon,
  Lock,
  Mic,
  Sparkles,
  Square,
  StickyNote,
  UploadCloud,
} from "lucide-react";
import { FormEvent, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useToast } from "../hooks/useToast";
import { aiService } from "../services/aiService";
import { extractErrorMessage } from "../services/api";
import { collectionService } from "../services/collectionService";
import { memoryService } from "../services/memoryService";
import { Collection, MemoryType } from "../types";

const TYPES: Array<{ value: MemoryType; label: string; icon: typeof ImageIcon; accept?: string }> = [
  { value: "photo", label: "Photograph", icon: ImageIcon, accept: "image/*" },
  { value: "video", label: "Video", icon: Film, accept: "video/*" },
  { value: "audio", label: "Audio", icon: Mic, accept: "audio/*" },
  { value: "document", label: "PDF / Document", icon: FileText, accept: ".pdf,.txt,.md,.csv,.doc,.docx,image/*" },
  { value: "diary", label: "Diary Entry", icon: Lock },
  { value: "note", label: "Personal Note", icon: StickyNote },
];

export function AddMemoryPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [collections, setCollections] = useState<Collection[]>([]);

  const [memoryType, setMemoryType] = useState<MemoryType>("photo");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [contentText, setContentText] = useState("");
  const [capturedDate, setCapturedDate] = useState("");
  const [capturedTime, setCapturedTime] = useState("");
  const [location, setLocation] = useState("");
  const [category, setCategory] = useState("");
  const [mood, setMood] = useState("");
  const [collectionId, setCollectionId] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [encryptContent, setEncryptContent] = useState(true);
  const [isFavorite, setIsFavorite] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [newCollectionName, setNewCollectionName] = useState("");
  const [creatingCol, setCreatingCol] = useState(false);

  // Audio recorder state
  const [recording, setRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    collectionService.list().then(setCollections).catch(() => {});
  }, []);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        const recordedFile = new File([blob], `voice-memory-${Date.now()}.webm`, { type: "audio/webm" });
        setFile(recordedFile);
        stream.getTracks().forEach((t) => t.stop());
        showToast("Voice recording captured.", "success");
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      showToast("Microphone permission denied or unavailable.", "error");
    }
  };

  const stopRecording = () => {
    mediaRecorderRef.current?.stop();
    setRecording(false);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      showToast("Please provide a title for your memory.", "error");
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("title", title.trim());
      fd.append("memory_type", memoryType);
      if (description.trim()) fd.append("description", description.trim());
      if (contentText.trim()) fd.append("content_text", contentText.trim());
      if (capturedDate) fd.append("captured_date", capturedDate);
      if (capturedTime) fd.append("captured_time", capturedTime);
      if (location.trim()) fd.append("location", location.trim());
      if (category.trim()) fd.append("category", category.trim());
      if (mood.trim()) fd.append("mood", mood.trim());
      if (collectionId) fd.append("collection", collectionId);
      fd.append("is_favorite", String(isFavorite));
      fd.append("encrypt_content", String(encryptContent));

      const tags = tagsInput
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
      tags.forEach((t) => fd.append("tags", t));

      if (file) {
        fd.append("file", file);
      }

      const created = await memoryService.create(fd);
      showToast("Memory saved and enriched with AI!", "success");
      navigate(`/memories/${created.id}`);
    } catch (err) {
      showToast(extractErrorMessage(err, "Failed to save memory."), "error");
    } finally {
      setSubmitting(false);
    }
  };

  const currentTypeSpec = TYPES.find((t) => t.value === memoryType);
  const needsFile = ["photo", "video", "audio", "document"].includes(memoryType);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-navy-900">Add New Memory</h1>
        <p className="mt-1 text-sm text-slate-500">
          Upload media or write an encrypted reflection. Photos automatically extract EXIF capture dates and AI captions.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="vault-card space-y-6 p-6 sm:p-8">
        {/* Memory Type Selector */}
        <div>
          <label className="mb-2.5 block text-xs font-bold uppercase tracking-wider text-slate-500">
            Memory Format
          </label>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            {TYPES.map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                type="button"
                onClick={() => {
                  setMemoryType(value);
                  setFile(null);
                }}
                className={`flex flex-col items-center gap-2 rounded-2xl border p-3.5 text-xs font-semibold transition ${
                  memoryType === value
                    ? "border-navy-800 bg-navy-900 text-white shadow-sm"
                    : "border-lavender-200 bg-lavender-50/60 text-navy-800 hover:bg-lavender-100"
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* File Dropzone */}
        {needsFile && (
          <div className="rounded-2xl border-2 border-dashed border-lavender-300 bg-lavender-50/70 p-6 text-center">
            <UploadCloud className="mx-auto h-9 w-9 text-lavender-600" />
            <p className="mt-2 text-sm font-semibold text-navy-900">
              {file ? `Selected: ${file.name}` : `Upload ${currentTypeSpec?.label}`}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {memoryType === "photo"
                ? "EXIF DateTimeOriginal & AI image description will run automatically."
                : memoryType === "document"
                ? "PDF and image text will be extracted via Tesseract OCR / pypdf."
                : "Max 50 MB per upload."}
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
              <label className="btn-primary cursor-pointer text-xs">
                Choose File
                <input
                  type="file"
                  accept={currentTypeSpec?.accept}
                  className="hidden"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                />
              </label>

              {memoryType === "audio" && (
                <button
                  type="button"
                  onClick={recording ? stopRecording : startRecording}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition ${
                    recording ? "bg-rose-600 text-white" : "btn-secondary"
                  }`}
                >
                  {recording ? (
                    <>
                      <Square className="h-3.5 w-3.5 fill-current" /> Stop Recording
                    </>
                  ) : (
                    <>
                      <Mic className="h-3.5 w-3.5" /> Record Microphone
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold text-navy-800">Title *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Sunset at Baga Beach, Goa"
              className="input-field"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-navy-800">
              Memory Date {memoryType === "photo" && <span className="font-normal text-slate-400">(optional – uses EXIF if blank)</span>}
            </label>
            <input
              type="date"
              value={capturedDate}
              onChange={(e) => setCapturedDate(e.target.value)}
              className="input-field"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-navy-800">Memory Time (optional)</label>
            <input
              type="time"
              value={capturedTime}
              onChange={(e) => setCapturedTime(e.target.value)}
              className="input-field"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-semibold text-navy-800">Smart Category</label>
              <button
                type="button"
                onClick={async () => {
                  const text = [title, description, contentText, location].filter(Boolean).join(" ");
                  if (!text.trim()) {
                    showToast("Enter a title or description first for AI categorization.", "info");
                    return;
                  }
                  try {
                    const res = await aiService.categorize({ text, memory_type: memoryType });
                    setCategory(res.result.category);
                    if (!tagsInput && res.result.suggested_tags.length > 0) {
                      setTagsInput(res.result.suggested_tags.join(", "));
                    }
                    showToast(`Suggested category: ${res.result.category}`, "success");
                  } catch {
                    showToast("Could not suggest category.", "error");
                  }
                }}
                className="text-[11px] font-bold text-lavender-600 hover:underline"
              >
                Auto-suggest with AI
              </button>
            </div>
            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="e.g., Travel, Family, College, Birthdays"
              className="input-field"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-semibold text-navy-800">Collection</label>
              <button
                type="button"
                onClick={() => setCreatingCol((c) => !c)}
                className="text-[11px] font-bold text-lavender-600 hover:underline"
              >
                {creatingCol ? "Cancel" : "+ New Collection"}
              </button>
            </div>
            {creatingCol ? (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newCollectionName}
                  onChange={(e) => setNewCollectionName(e.target.value)}
                  placeholder="Custom collection name..."
                  className="input-field py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={async () => {
                    if (!newCollectionName.trim()) return;
                    try {
                      const created = await collectionService.create({ name: newCollectionName.trim() });
                      setCollections((prev) => [...prev, created]);
                      setCollectionId(String(created.id));
                      setNewCollectionName("");
                      setCreatingCol(false);
                      showToast(`Collection "${created.name}" created.`, "success");
                    } catch (err) {
                      showToast(extractErrorMessage(err, "Could not create collection."), "error");
                    }
                  }}
                  className="btn-lavender px-3 py-2 text-xs"
                >
                  Add
                </button>
              </div>
            ) : (
              <select
                value={collectionId}
                onChange={(e) => setCollectionId(e.target.value)}
                className="input-field"
              >
                <option value="">Uncategorized</option>
                {collections.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-navy-800">Location</label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g., Goa, University Campus"
              className="input-field"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-navy-800">Mood</label>
            <select value={mood} onChange={(e) => setMood(e.target.value)} className="input-field">
              <option value="">Auto-detect or select</option>
              <option value="Joyful">Joyful</option>
              <option value="Grateful">Grateful</option>
              <option value="Nostalgic">Nostalgic</option>
              <option value="Peaceful">Peaceful</option>
              <option value="Reflective">Reflective</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold text-navy-800">Tags (comma separated)</label>
            <input
              type="text"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="travel, friends, farewell, 2024"
              className="input-field"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold text-navy-800">Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short context or story behind this memory..."
              className="input-field"
            />
          </div>

          {(memoryType === "diary" || memoryType === "note" || contentText) && (
            <div className="sm:col-span-2">
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-semibold text-navy-800">Diary / Note Content</label>
                <label className="inline-flex items-center gap-2 text-xs font-medium text-navy-800">
                  <input
                    type="checkbox"
                    checked={encryptContent}
                    onChange={(e) => setEncryptContent(e.target.checked)}
                    className="rounded border-lavender-300 text-navy-800"
                  />
                  Encrypt at rest (Fernet AES)
                </label>
              </div>
              <textarea
                rows={6}
                value={contentText}
                onChange={(e) => setContentText(e.target.value)}
                placeholder="Write your reflection or personal note here. Long entries are automatically summarized by AI..."
                className="input-field"
              />
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-lavender-100 pt-5">
          <label className="inline-flex items-center gap-2 text-sm font-medium text-navy-800">
            <input
              type="checkbox"
              checked={isFavorite}
              onChange={(e) => setIsFavorite(e.target.checked)}
              className="rounded border-lavender-300 text-navy-800"
            />
            Mark as Favorite
          </label>

          <button type="submit" disabled={submitting} className="btn-primary px-6">
            <Sparkles className="h-4 w-4" />
            {submitting ? "Saving & Enriching with AI..." : "Save to Vault"}
          </button>
        </div>
      </form>
    </div>
  );
}
