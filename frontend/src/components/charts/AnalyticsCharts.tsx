import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AnalyticsOverview } from "../../types";

const FALLBACK_COLORS = ["#6366f1", "#8b5cf6", "#0ea5e9", "#10b981", "#f43f5e", "#f59e0b", "#ec4899"];

export function MonthlyUploadsChart({ data }: { data: AnalyticsOverview["monthly_uploads"] }) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
          <defs>
            <linearGradient id="uploadsGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#6366f1" stopOpacity={0.35} />
              <stop offset="95%" stopColor="#6366f1" stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id="capturedGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#a855f7" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#a855f7" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" strokeOpacity={0.35} />
          <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
          <Tooltip
            contentStyle={{
              borderRadius: "12px",
              borderColor: "#e2e8f0",
              backgroundColor: "rgba(15, 23, 42, 0.92)",
              color: "#f8fafc",
              boxShadow: "0 10px 25px rgba(15, 23, 42, 0.25)",
            }}
          />
          <Area type="monotone" dataKey="uploads" name="Uploaded" stroke="#6366f1" strokeWidth={2.5} fill="url(#uploadsGrad)" />
          <Area type="monotone" dataKey="captured" name="Captured" stroke="#a855f7" strokeWidth={2.5} fill="url(#capturedGrad)" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function YearlyActivityChart({ data }: { data: AnalyticsOverview["yearly_activity"] }) {
  if (!data || data.length === 0) {
    return <p className="py-12 text-center text-sm text-slate-400">Add memories to view yearly activity.</p>;
  }
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" strokeOpacity={0.35} />
          <XAxis dataKey="year" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
          <Tooltip
            contentStyle={{
              borderRadius: "12px",
              borderColor: "#e2e8f0",
              backgroundColor: "rgba(15, 23, 42, 0.92)",
              color: "#f8fafc",
            }}
          />
          <Bar dataKey="count" name="Memories" fill="#6366f1" radius={[8, 8, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CategoryPieChart({ data }: { data: AnalyticsOverview["category_breakdown"] }) {
  if (!data || data.length === 0) {
    return <p className="py-12 text-center text-sm text-slate-400">No categorized memories yet.</p>;
  }
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="count"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius={54}
            outerRadius={88}
            paddingAngle={3}
          >
            {data.map((entry, idx) => (
              <Cell key={entry.name} fill={entry.color || FALLBACK_COLORS[idx % FALLBACK_COLORS.length]} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{
              borderRadius: "12px",
              borderColor: "#e2e8f0",
              backgroundColor: "rgba(15, 23, 42, 0.92)",
              color: "#f8fafc",
            }}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
