import { useState } from "react";

export default function ActivityChart({ data = [] }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const maxVal = Math.max(1, ...data.map((d) => d.count || 0));

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h3 className="text-base font-semibold text-white">Monthly Memory Activity</h3>
          <p className="text-xs text-slate-400">Memories captured across the last 12 months</p>
        </div>
        {hoveredIdx !== null && data[hoveredIdx] && (
          <div className="rounded-lg bg-indigo-500/20 px-3 py-1 text-xs font-medium text-indigo-300 border border-indigo-500/30">
            {data[hoveredIdx].month}: {data[hoveredIdx].count} memories
          </div>
        )}
      </div>

      <div className="flex h-44 items-end gap-2 pt-4">
        {data.map((item, idx) => {
          const pct = Math.max(6, Math.round((item.count / maxVal) * 100));
          const isHovered = hoveredIdx === idx;
          return (
            <div
              key={item.key}
              className="group flex flex-1 flex-col items-center gap-2 h-full justify-end cursor-pointer"
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              <span className="text-[11px] font-medium text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity">
                {item.count}
              </span>
              <div className="w-full flex items-end justify-center h-32">
                <div
                  style={{ height: `${item.count === 0 ? 4 : pct}%` }}
                  className={`w-full max-w-[28px] rounded-t-lg transition-all duration-200 ${
                    item.count === 0
                      ? "bg-slate-800"
                      : isHovered
                        ? "bg-indigo-400 shadow-lg shadow-indigo-500/30"
                        : "bg-gradient-to-t from-indigo-600 to-violet-500"
                  }`}
                />
              </div>
              <span className="text-[10px] text-slate-500 truncate w-full text-center">
                {item.month.split(" ")[0]}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
