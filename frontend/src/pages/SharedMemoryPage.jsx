import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Calendar, Download, Lock, MapPin, Sparkles } from "lucide-react";
import { apiRequest } from "../api/client";

export default function SharedMemoryPage() {
  const { token } = useParams();
  const [payload, setPayload] = useState(null);
  const [passcode, setPasscode] = useState("");
  const [needsPasscode, setNeedsPasscode] = useState(false);
  const [error, setError] = useState("");

  const fetchShared = async (pin = "") => {
    setError("");
    try {
      const q = pin ? `?passcode=${encodeURIComponent(pin)}` : "";
      const res = await apiRequest(`/shared/${token}/${q}`, { auth: false });
      setPayload(res);
      setNeedsPasscode(false);
    } catch (err) {
      if (err.data?.requires_passcode) {
        setNeedsPasscode(true);
      } else {
        setError(err.message || "Unable to load shared memory.");
      }
    }
  };

  useEffect(() => {
    fetchShared();
  }, [token]);

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 p-4">
        <div className="rounded-2xl border border-rose-500/30 bg-slate-900 p-8 text-center text-sm text-rose-300">
          {error}
        </div>
      </div>
    );
  }

  if (needsPasscode) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 p-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchShared(passcode);
          }}
          className="w-full max-w-sm rounded-2xl border border-slate-800 bg-slate-900 p-6 space-y-4"
        >
          <div className="flex items-center gap-2 text-white font-semibold">
            <Lock className="h-5 w-5 text-indigo-400" /> Passcode Protected Memory
          </div>
          <input
            type="password"
            required
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            placeholder="Enter share passcode"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
          />
          <button type="submit" className="w-full rounded-xl bg-indigo-600 py-2 text-sm font-semibold text-white">
            Unlock Shared Memory
          </button>
        </form>
      </div>
    );
  }

  if (!payload) {
    return <div className="flex min-h-screen items-center justify-center bg-slate-950 text-sm text-slate-400">Loading shared memory...</div>;
  }

  const { memory, permission } = payload;

  return (
    <div className="min-h-screen bg-slate-950 p-6 flex items-center justify-center">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-800 bg-slate-900 p-6 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between text-xs text-indigo-300">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <Sparkles className="h-4 w-4" /> Shared via Digital Memory Vault
          </span>
          <span className="rounded-full bg-slate-800 px-2.5 py-0.5 uppercase text-slate-300">{permission}</span>
        </div>

        <h1 className="text-2xl font-bold text-white">{memory.title}</h1>
        <div className="flex flex-wrap gap-4 text-xs text-slate-400">
          <span className="inline-flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5" /> {memory.captured_date}
          </span>
          {memory.location && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" /> {memory.location}
            </span>
          )}
        </div>

        {memory.file_url && memory.memory_type === "photo" && (
          <img src={memory.file_url} alt={memory.title} className="max-h-96 w-full rounded-xl object-contain bg-slate-950" />
        )}
        {memory.file_url && memory.memory_type === "video" && (
          <video controls src={memory.file_url} className="max-h-96 w-full rounded-xl bg-black" />
        )}
        {memory.file_url && memory.memory_type === "voice" && (
          <audio controls src={memory.file_url} className="w-full" />
        )}

        {memory.description && <p className="text-sm text-slate-300">{memory.description}</p>}
        {memory.content_text && (
          <div className="rounded-xl border border-slate-800 bg-slate-950 p-4 whitespace-pre-wrap text-sm text-slate-200">
            {memory.content_text}
          </div>
        )}

        {permission === "download" && memory.file_url && (
          <a
            href={memory.file_url}
            download
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            <Download className="h-4 w-4" /> Download Attachment
          </a>
        )}
      </div>
    </div>
  );
}
