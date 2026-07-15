import React, { useEffect, useRef } from "react";
import { Cpu, Terminal, Play, CheckCircle2, RotateCw, BarChart2 } from "lucide-react";

export default function GNNTrainingConsole({ 
  trainingStatus, 
  onTriggerTrain 
}) {
  const terminalEndRef = useRef(null);

  // Auto-scroll logs to bottom
  useEffect(() => {
    if (terminalEndRef.current) {
      terminalEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [trainingStatus?.logs]);

  const benchmarkData = trainingStatus?.benchmark || {};
  const isTraining = trainingStatus?.is_training || false;
  const isTrained = trainingStatus?.is_trained || false;
  const logs = trainingStatus?.logs || [];

  const metricsKeys = ["precision", "recall", "ndcg", "auc", "f1", "mrr", "map", "hit_rate"];

  const getMetricLabel = (key) => {
    switch (key) {
      case "precision": return "Precision@5";
      case "recall": return "Recall@5";
      case "ndcg": return "NDCG@5";
      case "auc": return "ROC-AUC";
      case "f1": return "F1-Score";
      case "mrr": return "MRR";
      case "map": return "MAP";
      case "hit_rate": return "Hit Rate@5";
      default: return key;
    }
  };

  return (
    <div className="glass-panel p-5 rounded-2xl flex flex-col h-full border border-white/8 shadow-xl">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Cpu className="w-5 h-5 text-accent-purple" />
          <h2 className="text-sm font-bold text-white tracking-wider uppercase font-sans">GNN Training Control</h2>
        </div>

        {/* Train Trigger Button */}
        <button
          onClick={onTriggerTrain}
          disabled={isTraining}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all duration-200 ${
            isTraining
              ? "bg-white/5 border-white/8 text-slate-500 cursor-not-allowed"
              : "bg-gradient-to-r from-violet-600 to-indigo-600 text-white border-white/10 hover:from-violet-500 hover:to-indigo-500 active:scale-95 shadow-md shadow-violet-500/10"
          }`}
        >
          {isTraining ? (
            <>
              <RotateCw className="w-3.5 h-3.5 animate-spin" /> Training...
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5" /> {isTrained ? "Retrain GNN Model" : "Train GNN Model"}
            </>
          )}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 flex-grow min-h-0">
        {/* Terminal Logs Panel */}
        <div className="flex flex-col h-[280px] bg-black/50 border border-white/6 rounded-xl overflow-hidden p-3.5 font-mono text-[10px] text-left">
          <div className="flex items-center gap-2 border-b border-white/5 pb-2 mb-2">
            <Terminal className="w-3.5 h-3.5 text-slate-500" />
            <span className="text-[9px] uppercase font-bold text-slate-400 tracking-wider">Neural Logs console</span>
            {isTrained && !isTraining && (
              <span className="ml-auto flex items-center gap-1 text-emerald-400 font-bold text-[8px] uppercase">
                <CheckCircle2 className="w-3 h-3" /> Synced
              </span>
            )}
          </div>
          
          <div className="flex-grow overflow-y-auto flex flex-col gap-1 pr-1 custom-scrollbar text-slate-300">
            {logs.map((log, idx) => (
              <div key={idx} className="leading-relaxed border-b border-white/1 pb-1">
                <span className="text-violet-400 select-none">sci-ai:~$</span> {log}
              </div>
            ))}
            {logs.length === 0 && (
              <div className="text-slate-600 italic py-4">
                Console idle. Click "Train GNN Model" to execute Node2Vec skip-gram, GraphSAGE aggregation, and LightGCN propagation training loops.
              </div>
            )}
            <div ref={terminalEndRef} />
          </div>
        </div>

        {/* Research Benchmark Comparison Table Panel */}
        <div className="flex flex-col bg-white/2 border border-white/6 rounded-xl p-3.5 text-left min-w-0">
          <div className="flex items-center gap-2 border-b border-white/5 pb-2 mb-2">
            <BarChart2 className="w-3.5 h-3.5 text-slate-500" />
            <span className="text-[9px] uppercase font-bold text-slate-400 tracking-wider">Research Benchmark (GNNs vs Heuristics)</span>
          </div>

          <div className="flex-grow overflow-x-auto overflow-y-auto max-h-[220px] custom-scrollbar">
            <table className="w-full text-[10px] border-collapse font-sans text-slate-300">
              <thead>
                <tr className="border-b border-white/10 text-slate-400">
                  <th className="py-2 text-left font-bold">Algorithm</th>
                  {metricsKeys.map(k => (
                    <th key={k} className="py-2 px-1 text-center font-bold font-mono">
                      {getMetricLabel(k)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {Object.keys(benchmarkData).map((algo) => {
                  const values = benchmarkData[algo] || {};
                  const isGNN = ["Node2Vec", "GraphSAGE", "LightGCN"].includes(algo);
                  
                  return (
                    <tr 
                      key={algo} 
                      className={`border-b border-white/5 hover:bg-white/4 transition-colors ${
                        algo === "LightGCN" ? "text-white font-semibold bg-white/3" : ""
                      }`}
                    >
                      <td className="py-2 pr-2 font-semibold">
                        {algo} {algo === "LightGCN" && "👑"}
                      </td>
                      {metricsKeys.map(k => {
                        const val = values[k] !== undefined ? values[k] : 0.0;
                        return (
                          <td 
                            key={k} 
                            className={`py-2 px-1 text-center font-mono ${
                              algo === "LightGCN" ? "text-emerald-400" : (isGNN ? "text-slate-200" : "text-slate-400")
                            }`}
                          >
                            {typeof val === "number" ? val.toFixed(3) : val}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
                {Object.keys(benchmarkData).length === 0 && (
                  <tr>
                    <td colSpan={metricsKeys.length + 1} className="py-6 text-center text-slate-500 italic">
                      Train the models to display classification and ranking benchmarks.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          
          <div className="mt-3 text-[9px] leading-normal text-slate-500">
            * Edge split: 80% train, 20% validation. Standard ranking evaluations evaluate node recommendations for holdout test links at Rank Cutoff K=5.
          </div>
        </div>
      </div>
    </div>
  );
}
