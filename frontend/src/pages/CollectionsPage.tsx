import { Edit3, FolderHeart, FolderPlus, Heart, Trash2, X } from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ConfirmDialog } from "../components/common/ConfirmDialog";
import { EmptyState } from "../components/common/EmptyState";
import { LoadingSpinner } from "../components/common/LoadingSpinner";
import { useToast } from "../hooks/useToast";
import { extractErrorMessage } from "../services/api";
import { collectionService } from "../services/collectionService";
import { Collection, CollectionCategory } from "../types";

const CATEGORY_OPTIONS: Array<{ value: CollectionCategory; label: string }> = [
  { value: "family", label: "Family" },
  { value: "friends", label: "Friends" },
  { value: "travel", label: "Travel" },
  { value: "college", label: "College" },
  { value: "birthdays", label: "Birthdays" },
  { value: "childhood", label: "Childhood" },
  { value: "custom", label: "Custom" },
];

export function CollectionsPage() {
  const { showToast } = useToast();
  const [collections, setCollections] = useState<Collection[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Collection | null>(null);

  const [name, setName] = useState("");
  const [categoryType, setCategoryType] = useState<CollectionCategory>("custom");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState("#6366f1");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await collectionService.list();
      setCollections(list);
    } catch (err) {
      showToast(extractErrorMessage(err, "Failed to load collections."), "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const resetForm = () => {
    setEditingId(null);
    setName("");
    setCategoryType("custom");
    setDescription("");
    setColor("#6366f1");
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      if (editingId) {
        await collectionService.update(editingId, {
          name: name.trim(),
          category_type: categoryType,
          description: description.trim(),
          color,
        });
        showToast("Collection updated.", "success");
      } else {
        await collectionService.create({
          name: name.trim(),
          category_type: categoryType,
          description: description.trim(),
          color,
        });
        showToast("Collection created.", "success");
      }
      resetForm();
      load();
    } catch (err) {
      showToast(extractErrorMessage(err, "Could not save collection."), "error");
    }
  };

  const handleEdit = (col: Collection) => {
    setEditingId(col.id);
    setName(col.name);
    setCategoryType(col.category_type);
    setDescription(col.description);
    setColor(col.color);
  };

  const handleToggleFavorite = async (col: Collection) => {
    try {
      await collectionService.update(col.id, { is_favorite: !col.is_favorite });
      load();
    } catch (err) {
      showToast(extractErrorMessage(err, "Update failed."), "error");
    }
  };

  const handleDelete = async (col: Collection) => {
    try {
      await collectionService.remove(col.id);
      showToast(`Deleted "${col.name}".`, "info");
      load();
    } catch (err) {
      showToast(extractErrorMessage(err, "Delete failed."), "error");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-navy-900">Collections & Albums</h1>
        <p className="mt-1 text-sm text-slate-500">
          Organize your life moments into themed albums like Family, Travel, College, and Birthdays.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="vault-card grid grid-cols-1 gap-3 p-5 md:grid-cols-6">
        <input
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Collection name..."
          className="input-field md:col-span-2"
        />
        <select
          value={categoryType}
          onChange={(e) => setCategoryType(e.target.value as CollectionCategory)}
          className="input-field"
        >
          {CATEGORY_OPTIONS.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Short description"
          className="input-field md:col-span-2"
        />
        <div className="flex items-center gap-2">
          <input
            type="color"
            value={color}
            onChange={(e) => setColor(e.target.value)}
            title="Accent color"
            className="h-10 w-11 shrink-0 cursor-pointer rounded-xl border border-lavender-200 bg-white p-1"
          />
          <button type="submit" className="btn-primary flex-1 text-xs">
            <FolderPlus className="h-4 w-4" />
            {editingId ? "Update" : "Create"}
          </button>
          {editingId && (
            <button type="button" onClick={resetForm} className="btn-secondary p-2.5" title="Cancel edit">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </form>

      {loading ? (
        <LoadingSpinner label="Loading your collections..." />
      ) : collections.length === 0 ? (
        <EmptyState
          icon={FolderHeart}
          title="No collections yet"
          description="Create your first album above to start grouping photos, notes, and documents."
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {collections.map((col) => (
            <div key={col.id} className="vault-card-hover flex flex-col justify-between p-5">
              <div>
                <div className="flex items-center justify-between">
                  <span
                    className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-bold text-white"
                    style={{ backgroundColor: col.color || "#4f46e5" }}
                  >
                    {col.category_type}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleToggleFavorite(col)}
                      className={`rounded-lg p-1.5 transition ${
                        col.is_favorite ? "bg-rose-50 text-rose-600" : "text-slate-400 hover:bg-lavender-50"
                      }`}
                    >
                      <Heart className={`h-4 w-4 ${col.is_favorite ? "fill-current" : ""}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleEdit(col)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-lavender-50 hover:text-navy-800"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(col)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <h2 className="mt-3 text-lg font-extrabold text-navy-900">{col.name}</h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  {col.description || "No description provided."}
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-lavender-100 pt-3 text-xs">
                <span className="font-semibold text-slate-500">{col.memory_count} memories</span>
                <Link
                  to={`/memories?collection=${col.id}`}
                  className="font-bold text-navy-800 hover:text-lavender-600"
                >
                  View Album →
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(confirmDelete)}
        title="Delete Collection?"
        message={`Delete album "${confirmDelete?.name}"? Memories inside will remain safe in your vault as uncategorized.`}
        confirmLabel="Delete Collection"
        onConfirm={async () => {
          if (!confirmDelete) return;
          await handleDelete(confirmDelete);
          setConfirmDelete(null);
        }}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}
