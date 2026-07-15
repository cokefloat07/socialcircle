import React, { useState, useEffect } from "react";
import { Sparkles, UserPlus, HelpCircle, CheckCircle, TrendingUp, Info } from "lucide-react";

export default function RecommendationEngine({ nodes, onGetRecommendations, recommendations, isGNNTrained }) {
  const [selectedNode, setSelectedNode] = useState("");

  useEffect(() => {
    if (nodes.length > 0 && !selectedNode) {
      setSelectedNode(nodes[0].id);
    }
  }, [nodes]);

  const handleSelectChange = (e) => {
    setSelectedNode(e.target.value);
    onGetRecommendations(e.target.value);
  };

  const triggerSearch = () => {
    if (selectedNode) {
      onGetRecommendations(selectedNode);
    }
  };

  // Trigger search automatically when selectedNode changes
  useEffect(() => {
    if (selectedNode) {
      onGetRecommendations(selectedNode);
    }
  }, [selectedNode]);

  const getProbabilityColor = (prob) => {
    if (prob >= 0.85) return "text-emerald-400 border-emerald-500/20 bg-emerald-500/5";
    if (prob >= 0.65) return "text-violet-400 border-violet-500/20 bg-violet-500/5";
    return "text-blue-400 border-blue-500/20 bg-blue-500/5";
  };

  return (
    <div className="glass-panel p-5 rounded-2xl flex flex-col h-full border border-white/8 shadow-xl">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-accent-pink animate-pulse" />
          <h2 className="text-sm font-bold text-white tracking-wider uppercase">GNN Link Prediction</h2>
        </div>

        {/* Selected User Select Box */}
        <select
          value={selectedNode}
          onChange={handleSelectChange}
          className="glass-input text-[10px] text-white px-2 py-1 rounded-lg cursor-pointer max-w-[150px] font-semibold focus:outline-none"
        >
          {nodes.map(n => (
            <option key={n.id} value={n.id} className="bg-black text-white">{n.name}</option>
          ))}
        </select>
      </div>

      {/* Info Warning if GNN not trained */}
      {!isGNNTrained && (
        <div className="flex items-start gap-2 p-2.5 mb-3 text-[10px] text-amber-300 bg-amber-500/5 border border-amber-500/20 rounded-xl leading-normal text-left">
          <Info className="w-3.5 h-3.5 text-amber-400 flex-shrink-0 mt-0.5" />
          <span>GNN has not been trained yet. Using heuristic Jaccard similarities to approximate predictions. Trigger training in the console to activate real-time GraphSAGE/LightGCN link predictions.</span>
        </div>
      )}

      {/* Recommendations Cards */}
      <div className="flex flex-col gap-2.5 overflow-y-auto flex-grow max-h-[360px] pr-1">
        {recommendations && recommendations.map((rec) => {
          const pct = Math.round(rec.probability * 100);
          return (
            <div
              key={rec.id}
              className="p-3 rounded-xl bg-white/2 border border-white/5 flex flex-col text-left hover:border-white/12 transition-all duration-200"
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex flex-col min-w-0">
                  <span className="text-xs font-bold text-white truncate">
                    {rec.name}
                  </span>
                  <span className="text-[9px] text-slate-400 truncate">
                    {rec.role} @ {rec.organization}
                  </span>
                </div>

                {/* Score percentage circle or pill */}
                <span className={`text-[10px] font-mono font-bold px-2 py-1 rounded-lg border ${getProbabilityColor(rec.probability)}`}>
                  {pct}% match
                </span>
              </div>

              {/* Explainable AI reasons */}
              <div className="flex flex-col gap-1 border-t border-white/4 pt-2 mt-1">
                <span className="text-[8px] uppercase tracking-wider font-bold text-slate-500 flex items-center gap-1">
                  <CheckCircle className="w-3 h-3 text-accent-pink" /> Explainable AI Rationale
                </span>
                <ul className="flex flex-col gap-1 mt-1 text-[9px] text-slate-300">
                  {rec.reasons.map((reason, idx) => (
                    <li key={idx} className="flex items-start gap-1 leading-normal">
                      <span className="text-accent-pink font-semibold">•</span>
                      <span>{reason}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          );
        })}

        {(!recommendations || recommendations.length === 0) && (
          <div className="flex flex-col items-center justify-center py-12 text-center opacity-65 flex-grow">
            <UserPlus className="w-8 h-8 text-slate-600 mb-2" />
            <span className="text-xs text-slate-500">No connection recommendations found. Check graph density.</span>
          </div>
        )}
      </div>
    </div>
  );
}
