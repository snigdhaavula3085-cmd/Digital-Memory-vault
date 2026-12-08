import { useEffect, useRef, useState } from "react";
import { Lock, Mic, Square, Upload, X } from "lucide-react";
import { apiRequest } from "../api/client";

const MEMORY_TYPES = [
  { value: "photo", label: "Photograph" },
  { value: "video", label: "Video" },
  { value: "voice", label: "Voice Recording" },
  { value: "diary", label: "Diary Entry" },
  { value: "note", label: "Personal Note" },
  { value: "document", label: "Document / PDF" },
];

export default function UploadMemoryModal({ isOpen, onClose, collections = [], onCreated }) {
  const [title, setTitle] = useState("");
  const [memoryType, setMemoryType] = useState("photo");
  const [collectionId, setCollectionId] = useState("");
  const [capturedDate, setCapturedDate] = useState(new Date().toISOString().slice(0, 10));
  const [location, setLocation] = useState("");
  const [mood, setMood] = useState("");
  const [tags, setTags] = useState("");
  const [description, setDescription] = useState("");
  const [contentText, setContentText] = useState("");
  const [encryptContent, setEncryptContent] = useState(true);
  const [file, setFile] = useState(null);
  const [recording, setRecording] = useState(false);
  const [recordedBlobUrl, setRecordedBlobUrl] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);

  useEffect(() => {
    if (!isOpen) {
      setError("");
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const startVoiceRecording = async () => {
    setError("");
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
        setRecordedBlobUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach((t) => t.stop());
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setError("Microphone access denied or unavailable. You can still upload an audio file.");
    }
  };

  const stopVoiceRecording = () => {
    if (mediaRecorderRef.current && recording) {
      mediaRecorderRef.current.stop();
      setRecording(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const formData = new FormData();
      formData.append("title", title);
      formData.append("memory_type", memoryType);
      if (collectionId) formData.append("collection", collectionId);
      formData.append("captured_date", capturedDate);
      if (location) formData.append("location", location);
      if (mood) formData.append("mood", mood);
      if (description) formData.append("description", description);
      if (contentText) formData.append("content_text", contentText);
      formData.append("encrypt_content", String(encryptContent));

      const tagList = tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
      tagList.forEach((t) => formData.append("tags", t));

      if (file) {
        formData.append("file", file);
      }

      const created = await apiRequest("/memories/", {
        method: "POST",
        body: formData,
        isFormData: true,
      });

      setTitle("");
      setDescription("");
      setContentText("");
      setTags("");
      setLocation("");
      setMood("");
      setFile(null);
      setRecordedBlobUrl(null);
      onCreated?.(created);
      onClose();
    } catch (err) {
      setError(err.message || "Failed to save memory.");
    } finally {
      setSubmitting(false);
    }
  };

  const needsFile = ["photo", "video", "voice", "document"].includes(memoryType);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-white">Preserve a New Memory</h2>
            <p className="text-xs text-slate-400">
              AI will automatically analyze, extract OCR text, summarize, and index your memory for semantic search.
            </p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Memory Type</label>
              <select
                value={memoryType}
                onChange={(e) => {
                  setMemoryType(e.target.value);
                  setFile(null);
                  setRecordedBlobUrl(null);
                }}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
              >
                {MEMORY_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Collection</label>
              <select
                value={collectionId}
                onChange={(e) => setCollectionId(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
              >
                <option value="">None (Uncategorized)</option>
                {collections.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Title *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Sunset at Goa Beach or College Farewell"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Capture / Event Date</label>
              <input
                type="date"
                value={capturedDate}
                onChange={(e) => setCapturedDate(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Location</label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g., Goa, Campus"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Mood (optional)</label>
              <input
                type="text"
                value={mood}
                onChange={(e) => setMood(e.target.value)}
                placeholder="Auto-detected if blank"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          {needsFile && (
            <div className="rounded-xl border border-dashed border-slate-700 bg-slate-950/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="flex cursor-pointer items-center gap-2 rounded-lg bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700">
                  <Upload className="h-4 w-4 text-indigo-400" />
                  <span>{file ? file.name : `Choose ${memoryType} file`}</span>
                  <input
                    type="file"
                    className="hidden"
                    onChange={(e) => {
                      setFile(e.target.files?.[0] || null);
                      setRecordedBlobUrl(null);
                    }}
                  />
                </label>

                {memoryType === "voice" && (
                  <button
                    type="button"
                    onClick={recording ? stopVoiceRecording : startVoiceRecording}
                    className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition ${
                      recording
                        ? "bg-rose-600 text-white animate-pulse"
                        : "bg-emerald-600/20 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-600/30"
                    }`}
                  >
                    {recording ? <Square className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                    {recording ? "Stop Recording" : "Record Voice Memo"}
                  </button>
                )}
              </div>
              {recordedBlobUrl && (
                <audio controls src={recordedBlobUrl} className="mt-3 w-full h-9" />
              )}
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Short Description</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Context about who was there or what made this moment special"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              {memoryType === "diary" ? "Diary Entry Content" : "Notes / Detailed Story"}
            </label>
            <textarea
              rows={4}
              value={contentText}
              onChange={(e) => setContentText(e.target.value)}
              placeholder="Write your thoughts, reflections, or story here..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 items-center">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Tags (comma-separated)</label>
              <input
                type="text"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                placeholder="e.g., friends, december, farewell"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <label className="mt-4 flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={encryptContent}
                onChange={(e) => setEncryptContent(e.target.checked)}
                className="h-4 w-4 rounded border-slate-700 bg-slate-950 text-indigo-600 focus:ring-indigo-500"
              />
              <Lock className="h-3.5 w-3.5 text-emerald-400" />
              Encrypt note/diary content at rest
            </label>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
            >
              {submitting ? "Preserving..." : "Save to Vault"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
