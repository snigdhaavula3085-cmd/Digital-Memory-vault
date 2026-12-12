import { ChevronLeft, ChevronRight, PlusCircle, Search, Trash2, Vault } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ConfirmDialog } from "../components/common/ConfirmDialog";
import { EmptyState } from "../components/common/EmptyState";
import { LoadingSpinner } from "../components/common/LoadingSpinner";
import { MemoryCard } from "../components/memories/MemoryCard";
import { ShareModal } from "../components/memories/ShareModal";
import { useDebounce } from "../hooks/useDebounce";
import { useToast } from "../hooks/useToast";
import { extractErrorMessage } from "../services/api";
import { collectionService } from "../services/collectionService";
import { memoryService } from "../services/memoryService";
import { Collection, Memory } from "../types";

export function MyMemoriesPage() {
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();
  const [memories, setMemories] = useState<Memory[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [tagsList, setTagsList] = useState<Array<{ id: number; name: string }>>([]);
  const [loading, setLoading] = useState(true);

  const [query, setQuery] = useState("");
  const debouncedQuery = useDebounce(query, 300);
  const [typeFilter, setTypeFilter] = useState("");
  const [collectionFilter, setCollectionFilter] = useState(searchParams.get("collection") || "");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [tagFilter, setTagFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [viewMode, setViewMode] = useState<"active" | "archived" | "trash">("active");
  const [ordering, setOrdering] = useState("-captured_date");
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [hasPrev, setHasPrev] = useState(false);

  const [shareMemory, setShareMemory] = useState<Memory | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{ memory: Memory; permanent: boolean } | null>(null);

  useEffect(() => {
    collectionService.list().then(setCollections).catch(() => {});
    memoryService.listTags().then(setTagsList).catch(() => {});
  }, []);

  const loadMemories = useCallback(async () => {
    setLoading(true);
    try {
      const res = await memoryService.list({
        q: debouncedQuery || undefined,
        type: typeFilter || undefined,
        collection: collectionFilter || undefined,
        tag: tagFilter || undefined,
        ...(categoryFilter ? { category: categoryFilter } : {}),
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        archived: viewMode === "archived" ? "true" : viewMode === "active" ? "false" : "all",
        deleted: viewMode === "trash",
        ordering,
        page,
      } as Record<string, unknown>);
      setMemories(res.results || []);
      setTotalCount(res.count || 0);
      setHasNext(Boolean(res.next));
      setHasPrev(Boolean(res.previous));
    } catch (err) {
      showToast(extractErrorMessage(err, "Failed to load memories."), "error");
    } finally {
      setLoading(false);
    }
  }, [debouncedQuery, typeFilter, collectionFilter, categoryFilter, tagFilter, dateFrom, dateTo, viewMode, ordering, page, showToast]);

  useEffect(() => {
    loadMemories();
  }, [loadMemories]);

  const handleToggleFavorite = async (mem: Memory) => {
    try {
      await memoryService.toggleFavorite(mem.id);
      loadMemories();
    } catch (err) {
      showToast(extractErrorMessage(err, "Could not update favorite."), "error");
    }
  };

  const handleToggleArchive = async (mem: Memory) => {
    try {
      await memoryService.toggleArchive(mem.id);
      showToast(mem.is_archived ? "Restored from archive." : "Moved to archive.", "info");
      loadMemories();
    } catch (err) {
      showToast(extractErrorMessage(err, "Could not update archive."), "error");
    }
  };

  const handleRestore = async (mem: Memory) => {
    try {
      await memoryService.restore(mem.id);
      showToast("Memory restored from trash.", "success");
      loadMemories();
    } catch (err) {
      showToast(extractErrorMessage(err, "Failed to restore."), "error");
    }
  };

  const executeDelete = async () => {
    if (!confirmDelete) return;
    try {
      await memoryService.remove(confirmDelete.memory.id, confirmDelete.permanent);
      showToast(
        confirmDelete.permanent ? "Memory permanently deleted." : "Memory moved to trash.",
        "info"
      );
      setConfirmDelete(null);
      loadMemories();
    } catch (err) {
      showToast(extractErrorMessage(err, "Failed to delete."), "error");
    }
  };

  const clearFilters = () => {
    setQuery("");
    setTypeFilter("");
    setCollectionFilter("");
    setCategoryFilter("");
    setTagFilter("");
    setDateFrom("");
    setDateTo("");
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900">My Memories</h1>
          <p className="mt-1 text-sm text-slate-500">
            Search, filter by date range, category, or tags, favorite, archive, and organize your vault.
          </p>
        </div>
        <Link to="/add-memory" className="btn-primary">
          <PlusCircle className="h-4 w-4" /> Add Memory
        </Link>
      </div>

      {/* Filters Bar */}
      <div className="vault-card space-y-4 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: "active", label: "Active Vault" },
                { id: "archived", label: "Archived" },
                { id: "trash", label: "Trash" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setViewMode(tab.id);
                  setPage(1);
                }}
                className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  viewMode === tab.id ? "bg-navy-900 text-white" : "bg-lavender-50 text-navy-800 hover:bg-lavender-100"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button type="button" onClick={clearFilters} className="text-xs font-semibold text-lavender-600 hover:underline">
            Reset Filters
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search title or description..."
              className="input-field pl-9"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            className="input-field"
          >
            <option value="">All Formats</option>
            <option value="photo">Photographs</option>
            <option value="video">Videos</option>
            <option value="audio">Audio</option>
            <option value="document">Documents / PDFs</option>
            <option value="diary">Diary Entries</option>
            <option value="note">Notes</option>
          </select>

          <select
            value={collectionFilter}
            onChange={(e) => {
              setCollectionFilter(e.target.value);
              setPage(1);
            }}
            className="input-field"
          >
            <option value="">All Collections</option>
            {collections.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select value={ordering} onChange={(e) => setOrdering(e.target.value)} className="input-field">
            <option value="-captured_date">Date (Newest first)</option>
            <option value="captured_date">Date (Oldest first)</option>
            <option value="-created_at">Recently Uploaded</option>
            <option value="title">Title (A–Z)</option>
          </select>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="input-field text-xs"
          >
            <option value="">All AI / Smart Categories</option>
            {["Travel", "Family", "Friends", "College", "Birthdays", "Childhood", "Work & Documents", "Personal"].map(
              (cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              )
            )}
          </select>

          <select
            value={tagFilter}
            onChange={(e) => {
              setTagFilter(e.target.value);
              setPage(1);
            }}
            className="input-field text-xs"
          >
            <option value="">All Tags</option>
            {tagsList.map((t) => (
              <option key={t.id} value={t.name}>
                #{t.name}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold text-slate-500">From</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              className="input-field py-2 text-xs"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold text-slate-500">To</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              className="input-field py-2 text-xs"
            />
          </div>
        </div>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading memories..." />
      ) : memories.length === 0 ? (
        <EmptyState
          icon={Vault}
          title="No memories match these filters"
          description="Try clearing your filters or add a new photograph, diary entry, or document."
          action={
            <Link to="/add-memory" className="btn-primary">
              <PlusCircle className="h-4 w-4" /> Add Memory
            </Link>
          }
        />
      ) : viewMode === "trash" ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {memories.map((mem) => (
            <div key={mem.id} className="vault-card flex flex-col justify-between p-5">
              <div>
                <h3 className="font-bold text-navy-900">{mem.title}</h3>
                <p className="mt-1 text-xs text-slate-500">{mem.description || "Moved to trash"}</p>
              </div>
              <div className="mt-4 flex gap-2">
                <button type="button" onClick={() => handleRestore(mem)} className="btn-lavender flex-1 text-xs">
                  Restore
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete({ memory: mem, permanent: true })}
                  className="inline-flex items-center justify-center gap-1 rounded-xl bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete Forever
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {memories.map((mem) => (
            <MemoryCard
              key={mem.id}
              memory={mem}
              onToggleFavorite={handleToggleFavorite}
              onToggleArchive={handleToggleArchive}
              onShare={setShareMemory}
            />
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalCount > 24 && (
        <div className="vault-card flex items-center justify-between px-4 py-3 text-xs font-semibold text-navy-800">
          <span>
            Showing page {page} · {totalCount} total memories
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!hasPrev}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="btn-secondary px-3 py-1.5 text-xs"
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Previous
            </button>
            <button
              type="button"
              disabled={!hasNext}
              onClick={() => setPage((p) => p + 1)}
              className="btn-secondary px-3 py-1.5 text-xs"
            >
              Next <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      <ShareModal memory={shareMemory} onClose={() => setShareMemory(null)} />
      <ConfirmDialog
        isOpen={Boolean(confirmDelete)}
        title={confirmDelete?.permanent ? "Permanently Delete Memory?" : "Move Memory to Trash?"}
        message={
          confirmDelete?.permanent
            ? `Are you sure you want to permanently delete "${confirmDelete?.memory.title}"? This action cannot be undone.`
            : `Move "${confirmDelete?.memory.title}" to Trash?`
        }
        confirmLabel={confirmDelete?.permanent ? "Delete Forever" : "Move to Trash"}
        onConfirm={executeDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}
