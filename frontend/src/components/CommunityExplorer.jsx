import React from "react";
import { Layers, Users, Shield, Tag } from "lucide-react";

export default function CommunityExplorer({ communities, colorMode, onToggleColorMode }) {
  if (!communities || !communities.community_details) {
    return (
      <div className="glass-panel p-5 rounded-2xl flex flex-col items-center justify-center h-full text-slate-500 text-xs">
        Loading community detection clusters...
      </div>
    );
  }

  const details = communities.community_details;
  const list = Object.keys(details).map(id => ({
    id: parseInt(id),
    ...details[id]
  }));

  const getThemeClass = (theme) => {
    switch (theme) {
      case "OpenAI":
        return "border-violet-500/20 text-violet-400";
      case "Vercel":
        return "border-blue-500/20 text-blue-400";
      case "Neo4j":
        return "border-emerald-500/20 text-emerald-400";
      case "a16z":
      case "Y Combinator":
        return "border-amber-500/20 text-amber-400";
      default:
        return "border-slate-500/20 text-slate-400";
    }
  };

  return (
    <div className="glass-panel p-5 rounded-2xl flex flex-col h-full border border-white/8 shadow-xl">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Layers className="w-5 h-5 text-accent-blue" />
          <h2 className="text-sm font-bold text-white tracking-wider uppercase">Community Explorer</h2>
        </div>

        {/* Color Toggler */}
        <button
          onClick={onToggleColorMode}
          className={`text-[9px] font-bold px-2.5 py-1 rounded-lg border transition-all ${
            colorMode === "community" 
              ? "bg-accent-blue/10 text-accent-blue border-accent-blue/20 shadow-md shadow-accent-blue/5" 
              : "bg-white/2 text-slate-400 border-white/8 hover:text-white"
          }`}
        >
          {colorMode === "community" ? "Community Mode Active" : "Color Communities"}
        </button>
      </div>

      {/* Grid of Community Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 overflow-y-auto flex-grow max-h-[360px] pr-1">
        {list.map((comm) => {
          return (
            <div
              key={comm.id}
              className="p-3.5 rounded-xl bg-white/2 border border-white/5 flex flex-col text-left hover:border-white/12 transition-all duration-200"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-bold text-slate-500">
                  CLUSTER #{comm.id}
                </span>
                
                {/* Community theme tag */}
                <span className={`text-[8px] font-bold px-2 py-0.5 rounded-md border uppercase tracking-wider ${getThemeClass(comm.primary_theme)}`}>
                  {comm.primary_theme}
                </span>
              </div>

              {/* Members stats */}
              <div className="flex items-center gap-4 text-xs font-semibold text-slate-300 mb-3">
                <div className="flex items-center gap-1">
                  <Users className="w-3.5 h-3.5 text-slate-400" />
                  <span>{comm.size} Members</span>
                </div>
                
                <div className="flex items-center gap-1 min-w-0">
                  <Shield className="w-3.5 h-3.5 text-slate-400" />
                  <span className="truncate" title={`Leader: ${comm.leader_name}`}>
                    Leader: <strong className="text-white">{comm.leader_name}</strong>
                  </span>
                </div>
              </div>

              {/* Display members initials (scrollable list) */}
              <div className="flex flex-col gap-1">
                <span className="text-[8px] font-bold uppercase text-slate-500 tracking-wider mb-1">Structural Core</span>
                <div className="flex flex-wrap gap-1">
                  {comm.nodes.slice(0, 7).map((nodeId, idx) => (
                    <span 
                      key={idx}
                      className="text-[9px] bg-white/5 px-2 py-0.5 rounded border border-white/5 text-slate-300 font-mono"
                    >
                      {nodeId.split("_").map(word => word[0]).join("").toUpperCase()}
                    </span>
                  ))}
                  {comm.nodes.length > 7 && (
                    <span className="text-[9px] bg-white/5 px-1.5 py-0.5 rounded border border-white/5 text-slate-500">
                      +{comm.nodes.length - 7}
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
