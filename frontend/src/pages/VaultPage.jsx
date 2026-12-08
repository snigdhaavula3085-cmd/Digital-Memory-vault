import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Sparkles } from "lucide-react";
import { apiRequest } from "../api/client";
import MemoryCard from "../components/MemoryCard";

export default function VaultPage({ collections = [], onOpenMemory, onShareMemory, refreshKey }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [memories, setMemories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [semanticQuery, setSemanticQuery] = useState(searchParams.get("semantic") || "");
  const [typeFilter, setTypeFilter] = useState("");
  const [collectionFilter, setCollectionFilter] = useState(searchParams.get("collection") || "");
  const [viewMode, setViewMode] = useState("active"); // active | favorites | archived | trash

  const fetchMemories = useCallback(async () => {
    setLoading(true);
    try {
      const qSemantic = searchParams.get("semantic");
      if (qSemantic) {
        const res = await apiRequest(`/memories/search/?q=${encodeURIComponent(qSemantic)}`);
        setMemories(res.results || []);
      } else {
        const params = new URLSearchParams();
        if (typeFilter) params.set("type", typeFilter);
        if (collectionFilter) params.set("collection", collectionFilter);
        if (viewMode === "favorites") params.set("favorite", "true");
        if (viewMode === "archived") params.set("archived", "true");
        if (viewMode === "trash") params.set("deleted", "true");
        const res = await apiRequest(`/memories/?${params.toString()}`);
        setMemories(res.results || res || []);
      }
    } catch {
      setMemories([]);
    } finally {
      setLoading(false);
    }
  }, [searchParams, typeFilter, collectionFilter, viewMode]);

  useEffect(() => {
    setSemanticQuery(searchParams.get("semantic") || "");
    fetchMemories();
  }, [fetchMemories, refreshKey, searchParams]);

  const runSemanticSearch = (e) => {
    e.preventDefault();
    if (semanticQuery.trim()) {
      setSearchParams({ semantic: semanticQuery.trim() });
    } else {
      setSearchParams({});
    }
  };

  const handleToggleFavorite = async (mem) => {
    await apiRequest(`/memories/${mem.id}/toggle-favorite/`, { method: "POST" });
    fetchMemories();
  };

  const handleToggleArchive = async (mem) => {
    await apiRequest(`/memories/${mem.id}/toggle-archive/`, { method: "POST" });
    fetchMemories();
  };

  const handleDelete = async (mem, permanent = false) => {
    await apiRequest(`/memories/${mem.id}/${permanent ? "?permanent=true" : ""}`, { method: "DELETE" });
    fetchMemories();
  };

  const handleRestore = async (mem) => {
    await apiRequest(`/memories/${mem.id}/restore/`, { method: "POST" });
    fetchMemories();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">Memory Vault</h2>
          <p className="text-sm text-slate-400">Browse, filter, or search naturally across all your saved memories</p>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: "active", label: "All Active" },
            { id: "favorites", label: "Favorites" },
            { id: "archived", label: "Archived" },
            { id: "trash", label: "Trash" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                setSearchParams({});
                setViewMode(tab.id);
              }}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-medium transition ${
                viewMode === tab.id && !searchParams.get("semantic")
                  ? "bg-indigo-600 text-white"
                  : "border border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Semantic Search + Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
        <form onSubmit={runSemanticSearch} className="flex flex-1 min-w-[240px] gap-2">
          <div className="relative flex-1">
            <Sparkles className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-violet-400" />
            <input
              type="text"
              value={semanticQuery}
              onChange={(e) => setSemanticQuery(e.target.value)}
              placeholder='Try: "My college farewell photos" or "Trip with friends in December"'
              className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <button type="submit" className="rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500">
            AI Search
          </button>
          {searchParams.get("semantic") && (
            <button
              type="button"
              onClick={() => {
                setSemanticQuery("");
                setSearchParams({});
              }}
              className="rounded-xl border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800"
            >
              Clear
            </button>
          )}
        </form>

        <select
          value={typeFilter}
          onChange={(e) => {
            setSearchParams({});
            setTypeFilter(e.target.value);
          }}
          className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
        >
          <option value="">All Types</option>
          <option value="photo">Photographs</option>
          <option value="video">Videos</option>
          <option value="voice">Voice Recordings</option>
          <option value="diary">Diary Entries</option>
          <option value="note">Personal Notes</option>
          <option value="document">Documents</option>
        </select>

        <select
          value={collectionFilter}
          onChange={(e) => {
            setSearchParams({});
            setCollectionFilter(e.target.value);
          }}
          className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
        >
          <option value="">All Collections</option>
          {collections.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {searchParams.get("semantic") && (
        <div className="text-xs text-violet-300">
          Showing semantic AI matches for: <span className="font-semibold">&ldquo;{searchParams.get("semantic")}&rdquo;</span> ({memories.length} found)
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-400">Searching your vault...</div>
      ) : memories.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 p-12 text-center text-sm text-slate-400">
          No matching memories found in this view.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {memories.map((mem) => (
            <MemoryCard
              key={mem.id}
              memory={mem}
              onOpen={onOpenMemory}
              onToggleFavorite={handleToggleFavorite}
              onToggleArchive={handleToggleArchive}
              onShare={onShareMemory}
              onDelete={handleDelete}
              onRestore={handleRestore}
            />
          ))}
        </div>
      )}
    </div>
  );
}
