import React, { useState, useEffect } from "react";
import { Search, Compass, ChevronRight, HelpCircle, AlertCircle, ArrowRight } from "lucide-react";

export default function RelationshipFinder({ nodes, onFindPath, pathResult, clearPath }) {
  const [source, setSource] = useState("");
  const [target, setTarget] = useState("");
  const [activePathTab, setActivePathTab] = useState("shortest"); // "shortest", "bfs", "dfs", "multiple"
  const [error, setError] = useState("");

  // Auto-select initial nodes if available
  useEffect(() => {
    if (nodes.length > 1) {
      if (!source) setSource(nodes[0].id);
      if (!target) setTarget(nodes[nodes.length - 1].id);
    }
  }, [nodes]);

  const handleSubmit = (e) => {
    e.preventDefault();
    setError("");
    if (!source || !target) {
      setError("Please select two people.");
      return;
    }
    if (source === target) {
      setError("Please select two different people.");
      return;
    }
    onFindPath(source, target);
  };

  const getPersonName = (id) => {
    const node = nodes.find(n => n.id === id);
    return node ? node.name : id;
  };

  const getPersonAvatar = (id) => {
    const node = nodes.find(n => n.id === id);
    return node ? node.avatar_url : "";
  };

  const getPersonOrg = (id) => {
    const node = nodes.find(n => n.id === id);
    return node ? `${node.role} @ ${node.organization}` : "";
  };

  const renderPathChain = (pathArray) => {
    if (!pathArray || pathArray.length === 0) {
      return (
        <div className="flex items-center gap-2 p-3 text-xs text-slate-500 bg-white/2 rounded-xl border border-white/5">
          <AlertCircle className="w-4 h-4 text-amber-500" />
          No path available between these users.
        </div>
      );
    }

    return (
      <div className="flex flex-wrap items-center gap-y-4 gap-x-2 py-4 px-2 bg-white/2 rounded-xl border border-white/5 justify-center">
        {pathArray.map((nodeId, idx) => (
          <React.Fragment key={idx}>
            <div className="flex items-center gap-2 bg-white/5 border border-white/10 px-3 py-1.5 rounded-xl text-xs hover:border-white/20 transition-all shadow-md">
              <img 
                src={getPersonAvatar(nodeId)} 
                alt={nodeId} 
                className="w-5 h-5 rounded-full border border-white/10"
              />
              <div className="flex flex-col text-left">
                <span className="font-bold text-white leading-none">{getPersonName(nodeId)}</span>
                <span className="text-[8px] text-slate-400 mt-0.5 truncate max-w-[100px]">{nodes.find(n => n.id === nodeId)?.organization}</span>
              </div>
            </div>
            {idx < pathArray.length - 1 && (
              <ArrowRight className="w-3.5 h-3.5 text-slate-500 animate-pulse" />
            )}
          </React.Fragment>
        ))}
      </div>
    );
  };

  return (
    <div className="glass-panel p-5 rounded-2xl flex flex-col h-full border border-white/8 shadow-xl">
      <div className="flex items-center gap-2 mb-4">
        <Compass className="w-5 h-5 text-accent-purple" />
        <h2 className="text-sm font-bold text-white tracking-wider uppercase">Relationship Discovery</h2>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1 text-left">
            <label className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Start Node</label>
            <select
              value={source}
              onChange={(e) => setSource(e.target.value)}
              className="glass-input text-xs text-white p-2.5 rounded-xl w-full cursor-pointer focus:ring-1 focus:ring-accent-purple"
            >
              {nodes.map(n => (
                <option key={n.id} value={n.id} className="bg-black text-white">{n.name}</option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1 text-left">
            <label className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Target Node</label>
            <select
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              className="glass-input text-xs text-white p-2.5 rounded-xl w-full cursor-pointer focus:ring-1 focus:ring-accent-purple"
            >
              {nodes.map(n => (
                <option key={n.id} value={n.id} className="bg-black text-white">{n.name}</option>
              ))}
            </select>
          </div>
        </div>

        {error && (
          <span className="text-[10px] text-red-400 font-semibold">{error}</span>
        )}

        <div className="flex gap-2">
          <button
            type="submit"
            className="flex-grow flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 transition-all border border-white/10 hover:border-white/20 active:scale-95 shadow-md shadow-violet-500/10"
          >
            <Search className="w-3.5 h-3.5" />
            Discover Connections
          </button>
          
          {pathResult && (
            <button
              type="button"
              onClick={clearPath}
              className="py-2.5 px-3 rounded-xl text-xs font-semibold text-slate-400 bg-white/5 border border-white/10 hover:text-white hover:bg-white/8 transition-all"
            >
              Clear
            </button>
          )}
        </div>
      </form>

      {/* Path Results Container */}
      {pathResult && (
        <div className="mt-4 flex flex-col flex-grow border-t border-white/5 pt-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex flex-col text-left">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Connection Details</span>
              <span className="text-xs font-bold text-white mt-0.5">
                Degree of Separation: <span className="text-accent-purple text-sm">{pathResult.degree_of_separation}</span>
              </span>
            </div>
            
            <div className="flex rounded-lg bg-white/5 border border-white/10 p-0.5 text-[9px] font-semibold">
              <button
                onClick={() => setActivePathTab("shortest")}
                className={`px-2 py-1 rounded-md transition-all ${activePathTab === "shortest" ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"}`}
              >
                Dijkstra
              </button>
              <button
                onClick={() => setActivePathTab("bfs")}
                className={`px-2 py-1 rounded-md transition-all ${activePathTab === "bfs" ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"}`}
              >
                BFS
              </button>
              <button
                onClick={() => setActivePathTab("dfs")}
                className={`px-2 py-1 rounded-md transition-all ${activePathTab === "dfs" ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"}`}
              >
                DFS
              </button>
            </div>
          </div>

          {/* Path Chain Animation */}
          {activePathTab === "shortest" && renderPathChain(pathResult.shortest_path)}
          {activePathTab === "bfs" && renderPathChain(pathResult.bfs_path)}
          {activePathTab === "dfs" && renderPathChain(pathResult.dfs_path)}

          {/* Step-by-Step Explanations */}
          {activePathTab === "shortest" && pathResult.explanations && (
            <div className="mt-3 flex flex-col gap-2 text-left bg-white/2 border border-white/5 rounded-xl p-3 flex-grow max-h-[170px] overflow-y-auto">
              <span className="text-[9px] uppercase font-bold tracking-wider text-slate-500 flex items-center gap-1.5">
                <HelpCircle className="w-3 h-3 text-accent-purple" /> Explainable AI Rationale
              </span>
              
              <ul className="flex flex-col gap-1.5 mt-1">
                {pathResult.explanations.map((reason, idx) => (
                  <li key={idx} className="text-[10px] text-slate-300 leading-normal flex items-start gap-1.5 border-b border-white/2 pb-1.5 last:border-0 last:pb-0">
                    <ChevronRight className="w-3 h-3 text-accent-purple flex-shrink-0 mt-0.5" />
                    <span>{reason}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
      
      {!pathResult && (
        <div className="flex flex-col items-center justify-center flex-grow py-8 text-center opacity-60">
          <Compass className="w-8 h-8 text-slate-600 mb-2 animate-spin-slow" />
          <span className="text-xs text-slate-500">Select two nodes to discover and visualize their structural connection path.</span>
        </div>
      )}
    </div>
  );
}
