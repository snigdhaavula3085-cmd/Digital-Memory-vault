import { useEffect, useState } from "react";
import { Check, Copy, Link2, Shield, Trash2, X } from "lucide-react";
import { apiRequest } from "../api/client";

export default function ShareModal({ memory, onClose }) {
  const [links, setLinks] = useState([]);
  const [permission, setPermission] = useState("view");
  const [passcode, setPasscode] = useState("");
  const [expiresHours, setExpiresHours] = useState("72");
  const [copiedId, setCopiedId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!memory) return;
    apiRequest(`/memories/${memory.id}/share/`)
      .then(setLinks)
      .catch(() => setLinks([]));
  }, [memory]);

  if (!memory) return null;

  const createLink = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const expiresAt = expiresHours
        ? new Date(Date.now() + Number(expiresHours) * 3600 * 1000).toISOString()
        : null;
      const created = await apiRequest(`/memories/${memory.id}/share/`, {
        method: "POST",
        body: { permission, passcode, expires_at: expiresAt },
      });
      setLinks((prev) => [created, ...prev]);
      setPasscode("");
    } catch (err) {
      setError(err.message || "Unable to create share link.");
    } finally {
      setLoading(false);
    }
  };

  const revokeLink = async (id) => {
    await apiRequest(`/share-links/${id}/`, { method: "DELETE" });
    setLinks((prev) => prev.filter((l) => l.id !== id));
  };

  const copyShareUrl = (link) => {
    const url = `${window.location.origin}/shared/${link.token}`;
    navigator.clipboard.writeText(url);
    setCopiedId(link.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-indigo-400" />
            <h3 className="text-lg font-bold text-white">Secure Share Link</h3>
          </div>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>
        <p className="mb-4 text-xs text-slate-400">
          Sharing <span className="font-semibold text-slate-200">{memory.title}</span> with permission controls.
        </p>

        {error && (
          <div className="mb-3 rounded-lg border border-rose-500/40 bg-rose-500/10 p-2.5 text-xs text-rose-300">
            {error}
          </div>
        )}

        <form onSubmit={createLink} className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-slate-400">Permission</label>
              <select
                value={permission}
                onChange={(e) => setPermission(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
              >
                <option value="view">View Only</option>
                <option value="download">View & Download</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Expires In</label>
              <select
                value={expiresHours}
                onChange={(e) => setExpiresHours(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
              >
                <option value="24">24 Hours</option>
                <option value="72">3 Days</option>
                <option value="168">7 Days</option>
                <option value="">Never</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-400">Optional Passcode</label>
            <input
              type="text"
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder="Leave blank for link-only access"
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white placeholder-slate-500"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-indigo-600 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            {loading ? "Generating..." : "Generate Permission-Controlled Link"}
          </button>
        </form>

        <div className="mt-4 space-y-2 max-h-48 overflow-y-auto">
          {links.map((link) => (
            <div
              key={link.id}
              className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2.5 text-xs"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 font-medium text-slate-200">
                  <Link2 className="h-3.5 w-3.5 text-indigo-400" />
                  <span className="uppercase">{link.permission}</span>
                  {link.has_passcode && (
                    <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] text-emerald-300">PIN</span>
                  )}
                </div>
                <p className="mt-0.5 text-[11px] text-slate-500">Views: {link.view_count}</p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => copyShareUrl(link)}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-slate-200 hover:bg-slate-700"
                >
                  {copiedId === link.id ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedId === link.id ? "Copied" : "Copy"}
                </button>
                <button
                  onClick={() => revokeLink(link.id)}
                  title="Revoke link"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
