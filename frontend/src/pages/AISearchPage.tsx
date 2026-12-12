import { Cpu, Search, Sparkles } from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { EmptyState } from "../components/common/EmptyState";
import { LoadingSpinner } from "../components/common/LoadingSpinner";
import { MemoryCard } from "../components/memories/MemoryCard";
import { ShareModal } from "../components/memories/ShareModal";
import { useToast } from "../hooks/useToast";
import { aiService } from "../services/aiService";
import { extractErrorMessage } from "../services/api";
import { memoryService } from "../services/memoryService";
import { AIStatus, Memory } from "../types";

const SAMPLE_QUERIES = [
  "My college farewell photos",
  "My birthday photos from 2024",
  "Trip with friends in December",
  "Sunset walk at Goa beach",
  "Handwritten family recipe document",
];

export function AISearchPage() {
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState(searchParams.get("q") || "");
  const [results, setResults] = useState<Memory[]>([]);
  const [aiStatus, setAiStatus] = useState<AIStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [shareMemory, setShareMemory] = useState<Memory | null>(null);

  useEffect(() => {
    aiService.getStatus().then(setAiStatus).catch(() => {});
  }, []);

  const runSearch = useCallback(
    async (qText: string) => {
      const clean = qText.trim();
      if (!clean) return;
      setLoading(true);
      setHasSearched(true);
      try {
        const res = await aiService.semanticSearch(clean);
        setResults(res.results || []);
      } catch (err) {
        showToast(extractErrorMessage(err, "AI search failed."), "error");
      } finally {
        setLoading(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    const initialQ = searchParams.get("q");
    if (initialQ) {
      setQuery(initialQ);
      runSearch(initialQ);
    }
  }, [searchParams, runSearch]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setSearchParams({ q: query.trim() });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900">AI Smart Semantic Search</h1>
          <p className="mt-1 text-sm text-slate-500">
            Search your vault naturally by meaning, people, mood, OCR text, or time period—no exact filenames needed.
          </p>
        </div>

        {aiStatus && (
          <div className="inline-flex items-center gap-2 rounded-xl border border-lavender-200 bg-white px-3.5 py-2 text-xs font-semibold text-navy-800 dark:border-slate-700 dark:bg-slate-800 dark:text-lavender-200">
            <Cpu className="h-4 w-4 text-lavender-600" />
            <span>Engine: {aiStatus.semantic_search.engine}</span>
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="vault-card space-y-4 p-5">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Sparkles className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-lavender-600" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder='Ask naturally, e.g. "My college farewell photos" or "Trip with friends in December"...'
              className="input-field pl-10"
            />
          </div>
          <button type="submit" disabled={loading} className="btn-primary px-6">
            <Search className="h-4 w-4" />
            {loading ? "Searching..." : "Search Memories"}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-500">Try asking:</span>
          {SAMPLE_QUERIES.map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => {
                setQuery(sample);
                setSearchParams({ q: sample });
              }}
              className="rounded-full border border-lavender-200 bg-lavender-50 px-3 py-1 text-xs font-medium text-navy-800 transition hover:bg-lavender-100 dark:border-slate-700 dark:bg-slate-800 dark:text-lavender-200"
            >
              {sample}
            </button>
          ))}
        </div>
      </form>

      {loading ? (
        <LoadingSpinner label="Analyzing semantic meaning across your vault..." />
      ) : !hasSearched ? (
        <EmptyState
          icon={Sparkles}
          title="Ask anything about your memories"
          description="Our AI ranks matches across titles, diary text, AI image descriptions, OCR extracted text, locations, tags, and dates."
        />
      ) : results.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No matching memories found"
          description={`We couldn't find memories matching "${searchParams.get("q")}". Try broader phrasing or different keywords.`}
        />
      ) : (
        <div className="space-y-4">
          <p className="text-xs font-semibold text-slate-500">
            Found {results.length} semantic match{results.length === 1 ? "" : "es"} for &ldquo;{searchParams.get("q")}&rdquo;
          </p>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {results.map((mem) => (
              <MemoryCard
                key={mem.id}
                memory={mem}
                onToggleFavorite={async (m) => {
                  await memoryService.toggleFavorite(m.id);
                  runSearch(query);
                }}
                onShare={setShareMemory}
              />
            ))}
          </div>
        </div>
      )}

      <ShareModal memory={shareMemory} onClose={() => setShareMemory(null)} />
    </div>
  );
}
