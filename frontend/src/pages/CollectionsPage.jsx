import { useState } from "react";
import { Link } from "react-router-dom";
import { FolderPlus, Heart, Trash2 } from "lucide-react";
import { apiRequest } from "../api/client";

export default function CollectionsPage({ collections = [], onRefresh }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState("#6366f1");
  const [error, setError] = useState("");

  const createCollection = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await apiRequest("/collections/", {
        method: "POST",
        body: { name, description, color },
      });
      setName("");
      setDescription("");
      onRefresh?.();
    } catch (err) {
      setError(err.message);
    }
  };

  const toggleFav = async (col) => {
    await apiRequest(`/collections/${col.id}/`, {
      method: "PATCH",
      body: { is_favorite: !col.is_favorite },
    });
    onRefresh?.();
  };

  const deleteCollection = async (col) => {
    await apiRequest(`/collections/${col.id}/`, { method: "DELETE" });
    onRefresh?.();
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white">Personalized Collections</h2>
        <p className="text-sm text-slate-400">
          Organize memories into albums like Birthdays, Family Moments, Travel Experiences, and College Life
        </p>
      </div>

      <form
        onSubmit={createCollection}
        className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:grid-cols-4"
      >
        <input
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New collection name..."
          className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
        />
        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Description (optional)"
          className="sm:col-span-2 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
        />
        <div className="flex gap-2">
          <input
            type="color"
            value={color}
            onChange={(e) => setColor(e.target.value)}
            className="h-9 w-11 cursor-pointer rounded-xl border border-slate-700 bg-slate-950 p-1"
          />
          <button
            type="submit"
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            <FolderPlus className="h-4 w-4" /> Create
          </button>
        </div>
      </form>

      {error && <p className="text-xs text-rose-400">{error}</p>}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {collections.map((col) => (
          <div
            key={col.id}
            className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/75 p-5"
          >
            <div>
              <div className="mb-3 flex items-center justify-between">
                <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: col.color }} />
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => toggleFav(col)}
                    className={`rounded-lg p-1.5 ${
                      col.is_favorite ? "text-rose-400 bg-rose-500/15" : "text-slate-400 hover:bg-slate-800"
                    }`}
                  >
                    <Heart className={`h-4 w-4 ${col.is_favorite ? "fill-current" : ""}`} />
                  </button>
                  <button
                    onClick={() => deleteCollection(col)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <h3 className="text-lg font-bold text-white">{col.name}</h3>
              <p className="mt-1 text-xs text-slate-400">{col.description || "No description"}</p>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-slate-800 pt-3 text-xs">
              <span className="text-slate-400">{col.memory_count} memories</span>
              <Link to={`/vault?collection=${col.id}`} className="font-semibold text-indigo-400 hover:underline">
                Open Album →
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
