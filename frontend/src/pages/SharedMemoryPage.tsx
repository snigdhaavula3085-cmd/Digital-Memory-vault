import { Calendar, Download, Lock, MapPin, ShieldCheck } from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { LoadingSpinner } from "../components/common/LoadingSpinner";
import { extractErrorMessage } from "../services/api";
import { memoryService } from "../services/memoryService";
import { Memory } from "../types";
import { formatDate } from "../utils/format";

export function SharedMemoryPage() {
  const { token } = useParams<{ token: string }>();
  const [loading, setLoading] = useState(true);
  const [requiresPasscode, setRequiresPasscode] = useState(false);
  const [passcode, setPasscode] = useState("");
  const [error, setError] = useState("");
  const [data, setData] = useState<{
    permission: "view" | "download";
    expires_at: string | null;
    view_count: number;
    memory: Partial<Memory> & { tag_names: string[] };
  } | null>(null);

  const load = useCallback(
    async (code?: string) => {
      if (!token) return;
      setLoading(true);
      setError("");
      try {
        const res = await memoryService.getSharedPublic(token, code);
        setData(res);
        setRequiresPasscode(false);
      } catch (err: unknown) {
        const msg = extractErrorMessage(err, "Unable to open shared memory.");
        if (msg.toLowerCase().includes("passcode")) {
          setRequiresPasscode(true);
          if (code) setError("Incorrect passcode. Please try again.");
        } else {
          setError(msg);
        }
      } finally {
        setLoading(false);
      }
    },
    [token]
  );

  useEffect(() => {
    load();
  }, [load]);

  const handleUnlock = (e: FormEvent) => {
    e.preventDefault();
    load(passcode);
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-lavender-50">
        <LoadingSpinner label="Verifying shared memory link..." />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-lavender-50 px-4 py-12">
      <div className="mx-auto max-w-2xl">
        <div className="mb-6 flex items-center justify-center gap-2 text-navy-900">
          <ShieldCheck className="h-6 w-6 text-lavender-600" />
          <span className="text-lg font-extrabold">Digital Memory Vault · Secure Share</span>
        </div>

        {requiresPasscode ? (
          <div className="vault-card mx-auto max-w-md p-8 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-lavender-100 text-navy-800">
              <Lock className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold text-navy-900">Passcode Protected Memory</h1>
            <p className="mt-1 text-sm text-slate-500">Enter the passcode provided by the owner to view this memory.</p>
            {error && <p className="mt-3 text-xs font-semibold text-rose-600">{error}</p>}
            <form onSubmit={handleUnlock} className="mt-5 space-y-3">
              <input
                type="password"
                required
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Enter passcode"
                className="input-field text-center"
              />
              <button type="submit" className="btn-primary w-full">
                Unlock Shared Memory
              </button>
            </form>
          </div>
        ) : error ? (
          <div className="vault-card p-8 text-center">
            <h1 className="text-xl font-bold text-navy-900">Link Unavailable</h1>
            <p className="mt-2 text-sm text-slate-500">{error}</p>
          </div>
        ) : (
          data && (
            <div className="vault-card overflow-hidden">
              {data.memory.memory_type === "photo" && data.memory.file_url && (
                <img src={data.memory.file_url} alt={data.memory.title} className="max-h-96 w-full object-cover" />
              )}
              {data.memory.memory_type === "video" && data.memory.file_url && (
                <video controls src={data.memory.file_url} className="max-h-96 w-full bg-black" />
              )}
              {data.memory.memory_type === "audio" && data.memory.file_url && (
                <div className="bg-navy-900 p-6">
                  <audio controls src={data.memory.file_url} className="w-full" />
                </div>
              )}

              <div className="space-y-4 p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h1 className="text-2xl font-extrabold text-navy-900">{data.memory.title}</h1>
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5 text-lavender-600" />
                        {formatDate(data.memory.captured_date)}
                      </span>
                      {data.memory.location && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-lavender-600" />
                          {data.memory.location}
                        </span>
                      )}
                    </div>
                  </div>
                  {data.permission === "download" && data.memory.file_url && (
                    <a
                      href={data.memory.file_url}
                      download={data.memory.original_filename || true}
                      className="btn-primary text-xs"
                    >
                      <Download className="h-4 w-4" /> Download File
                    </a>
                  )}
                </div>

                {data.memory.description && <p className="text-sm text-slate-700">{data.memory.description}</p>}
                {data.memory.content_text && (
                  <div className="rounded-2xl border border-lavender-200 bg-lavender-50/70 p-4 text-sm leading-relaxed text-navy-900 whitespace-pre-wrap">
                    {data.memory.content_text}
                  </div>
                )}
                {data.memory.ai_caption && (
                  <div className="rounded-xl bg-lavender-50 px-4 py-3 text-xs text-navy-800">
                    <span className="font-bold">AI Description:</span> {data.memory.ai_caption}
                  </div>
                )}
              </div>
            </div>
          )
        )}
      </div>
    </div>
  );
}
