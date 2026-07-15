import React, { useState } from "react";
import { Award, Search, Sparkles, Filter } from "lucide-react";

export default function InfluenceDashboard({ centralities, onSelectNode }) {
  const [metric, setMetric] = useState("pagerank"); // "pagerank", "betweenness", "closeness", "degree"
  const [searchQuery, setSearchQuery] = useState("");

  const handleMetricChange = (e) => {
    setMetric(e.target.value);
  };

  // Sort and filter centralities
  const sortedAndFiltered = [...centralities]
    .filter(c => c.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                 c.organization.toLowerCase().includes(searchQuery.toLowerCase()))
    .sort((a, b) => (b[metric] || 0) - (a[metric] || 0));

  const getArchetypeBadge = (category) => {
    switch (category) {
      case "Connector":
        return <span className="bg-blue-500/10 text-blue-400 border border-blue-500/20 text-[8px] font-bold px-1.5 py-0.5 rounded-full uppercase tracking-wider">Connector</span>;
      case "Community Leader":
        return <span className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[8px] font-bold px-1.5 py-0.5 rounded-full uppercase tracking-wider">Leader</span>;
      case "Bridge User":
        return <span className="bg-purple-500/10 text-purple-400 border border-purple-500/20 text-[8px] font-bold px-1.5 py-0.5 rounded-full uppercase tracking-wider">Bridge</span>;
      default:
        return <span className="bg-slate-500/10 text-slate-400 border border-slate-500/20 text-[8px] font-bold px-1.5 py-0.5 rounded-full uppercase tracking-wider">Builder</span>;
    }
  };

  return (
    <div className="glass-panel p-5 rounded-2xl flex flex-col h-full border border-white/8 shadow-xl">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Award className="w-5 h-5 text-accent-green" />
          <h2 className="text-sm font-bold text-white tracking-wider uppercase">Influence Leaderboard</h2>
        </div>

        {/* Metric Selector */}
        <div className="flex items-center gap-1.5 bg-white/5 border border-white/10 rounded-xl px-2 py-1">
          <Filter className="w-3 h-3 text-slate-400" />
          <select
            value={metric}
            onChange={handleMetricChange}
            className="bg-transparent text-[10px] text-white border-none cursor-pointer focus:outline-none font-semibold"
          >
            <option value="pagerank" className="bg-black text-white">PageRank</option>
            <option value="betweenness" className="bg-black text-white">Betweenness</option>
            <option value="closeness" className="bg-black text-white">Closeness</option>
            <option value="degree" className="bg-black text-white">Degree</option>
          </select>
        </div>
      </div>

      {/* Search Input */}
      <div className="glass-panel px-3 py-2 mb-3 rounded-xl border border-white/5 flex items-center gap-2">
        <Search className="w-3.5 h-3.5 text-slate-500" />
        <input
          type="text"
          placeholder="Filter influencers..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="bg-transparent border-none text-[10px] text-white placeholder-slate-500 w-full focus:outline-none"
        />
      </div>

      {/* Leaderboard List */}
      <div className="flex flex-col gap-2 overflow-y-auto flex-grow max-h-[360px] pr-1">
        {sortedAndFiltered.map((person, idx) => {
          const score = person[metric] || 0;
          const displayScore = score.toFixed(4);

          return (
            <div
              key={person.id}
              onClick={() => onSelectNode(person.id)}
              className="flex items-center justify-between p-2.5 rounded-xl bg-white/2 border border-white/5 hover:bg-white/5 hover:border-white/12 cursor-pointer transition-all duration-200 group"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {/* Ranking Index */}
                <span className="text-[10px] font-bold text-slate-500 w-4 text-center">
                  {idx + 1}
                </span>

                <div className="flex flex-col text-left min-w-0">
                  <span className="text-xs font-bold text-white leading-tight group-hover:text-accent-green transition-colors truncate">
                    {person.name}
                  </span>
                  <span className="text-[9px] text-slate-400 mt-0.5 truncate">
                    {person.role} @ {person.organization}
                  </span>
                </div>
              </div>

              <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
                {/* Archetype badge */}
                {getArchetypeBadge(person.category)}
                
                {/* Score details */}
                <div className="flex items-center gap-1">
                  <span className="text-[10px] font-mono font-bold text-slate-300">
                    {displayScore}
                  </span>
                </div>
              </div>
            </div>
          );
        })}

        {sortedAndFiltered.length === 0 && (
          <div className="text-center py-6 text-xs text-slate-500">
            No influencers match your filter.
          </div>
        )}
      </div>
    </div>
  );
}
