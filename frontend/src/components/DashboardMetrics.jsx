import React from "react";
import { Users, Share2, Activity, Network, Layers, GitPullRequest } from "lucide-react";

export default function DashboardMetrics({ metrics }) {
  if (!metrics) return null;

  const cardData = [
    {
      title: "Total Nodes",
      value: metrics.total_nodes || 0,
      subText: "Individuals in Network",
      icon: Users,
      color: "text-accent-blue border-blue-500/20",
      glow: "shadow-blue-500/5",
    },
    {
      title: "Total Edges",
      value: metrics.total_edges || 0,
      subText: "Active Connections",
      icon: Share2,
      color: "text-accent-purple border-purple-500/20",
      glow: "shadow-purple-500/5",
    },
    {
      title: "Avg Path Length",
      value: metrics.avg_path_length || 0,
      subText: "Steps between any two nodes",
      icon: GitPullRequest,
      color: "text-pink-400 border-pink-500/20",
      glow: "shadow-pink-500/5",
    },
    {
      title: "Graph Density",
      value: `${((metrics.density || 0) * 100).toFixed(1)}%`,
      subText: "Interconnectedness Ratio",
      icon: Activity,
      color: "text-emerald-400 border-emerald-500/20",
      glow: "shadow-emerald-500/5",
    },
    {
      title: "Avg Connection Degree",
      value: (metrics.avg_degree || 0).toFixed(2),
      subText: "Mean neighbors per node",
      icon: Network,
      color: "text-amber-400 border-amber-500/20",
      glow: "shadow-amber-500/5",
    },
    {
      title: "Communities Detected",
      value: metrics.num_communities || 0,
      subText: "Louvain Clusters",
      icon: Layers,
      color: "text-cyan-400 border-cyan-500/20",
      glow: "shadow-cyan-500/5",
    },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-6 gap-4 mb-6">
      {cardData.map((card, idx) => {
        const Icon = card.icon;
        return (
          <div
            key={idx}
            className={`glass-panel p-4 rounded-xl relative overflow-hidden transition-all duration-300 hover:-translate-y-1 border shadow-md ${card.glow} hover:border-white/20 group`}
          >
            {/* Background Accent Pulse */}
            <div className="absolute -right-4 -bottom-4 w-12 h-12 bg-white/2 opacity-25 rounded-full group-hover:scale-150 transition-all duration-500" />
            
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                {card.title}
              </span>
              <Icon className={`w-4 h-4 ${card.color.split(" ")[0]}`} />
            </div>
            
            <div className="flex flex-col">
              <span className="text-2xl font-bold tracking-tight text-white group-hover:text-transparent group-hover:bg-clip-text group-hover:bg-gradient-to-r group-hover:from-white group-hover:to-slate-300">
                {card.value}
              </span>
              <span className="text-[10px] text-slate-500 mt-1 truncate">
                {card.subText}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
