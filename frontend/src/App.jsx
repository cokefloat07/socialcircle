import React, { useState, useEffect } from "react";
import confetti from "canvas-confetti";
import { 
  Network, 
  HelpCircle, 
  Settings, 
  Cpu, 
  PlusCircle, 
  FolderSync, 
  Info,
  GitCommit,
  XCircle,
  TrendingUp,
  Award,
  Layers,
  Sparkles,
  Compass
} from "lucide-react";

// Components
import DashboardMetrics from "./components/DashboardMetrics";
import GraphCanvas from "./components/GraphCanvas";
import RelationshipFinder from "./components/RelationshipFinder";
import InfluenceDashboard from "./components/InfluenceDashboard";
import CommunityExplorer from "./components/CommunityExplorer";
import RecommendationEngine from "./components/RecommendationEngine";
import GNNTrainingConsole from "./components/GNNTrainingConsole";

let apiurl = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";
if (apiurl.endsWith("/")) {
  apiurl = apiurl.slice(0, -1);
}
const BASE_URL = apiurl;

export default function App() {
  // Graph States
  const [nodes, setNodes] = useState([]);
  const [edges, setEdges] = useState([]);
  const [metrics, setMetrics] = useState({});
  const [centralities, setCentralities] = useState([]);
  const [communities, setCommunities] = useState({});
  const [recommendations, setRecommendations] = useState([]);
  
  // Interaction States
  const [activeTab, setActiveTab] = useState("discovery"); // "discovery", "influence", "recommend", "communities"
  const [highlightPath, setHighlightPath] = useState([]);
  const [pathResult, setPathResult] = useState(null);
  const [colorMode, setColorMode] = useState("community"); // "community", "organization", "centrality"
  const [selectedMetric, setSelectedMetric] = useState("pagerank"); // "pagerank", "betweenness", "closeness"
  
  // Forms states (Dynamic graph modifications)
  const [showAddForm, setShowAddForm] = useState(false);
  const [newNode, setNewNode] = useState({ id: "", name: "", role: "", organization: "" });
  const [newEdge, setNewEdge] = useState({ source: "", target: "", weight: 1.0, type: "colleague" });
  const [formMsg, setFormMsg] = useState({ type: "", text: "" });

  // GNN States
  const [trainingStatus, setTrainingStatus] = useState({
    is_training: false,
    is_trained: false,
    logs: [],
    benchmark: {}
  });

  // Load all initial graph data
  const loadData = async () => {
    try {
      const res = await fetch(`${BASE_URL}/api/graph`);
      if (!res.ok) throw new Error("API Offline");
      const data = await res.json();
      
      setNodes(data.nodes);
      setEdges(data.edges);
      setMetrics(data.metrics);
      
      // Sort nodes to make centralities leaderboard
      const centList = [...data.nodes].map(node => ({
        id: node.id,
        name: node.name,
        role: node.role,
        organization: node.organization,
        pagerank: node.pagerank,
        betweenness: node.betweenness,
        closeness: node.closeness,
        degree: node.degree,
        category: node.category
      }));
      setCentralities(centList);
      
      // Load communities data
      const commRes = await fetch(`${BASE_URL}/api/communities`);
      const commData = await commRes.json();
      setCommunities(commData);
    } catch (err) {
      console.error("Failed to load initial graph data:", err);
    }
  };

  // Load GNN state
  const loadGNNStatus = async () => {
    try {
      const res = await fetch(`${BASE_URL}/api/train/status`);
      const data = await res.json();
      setTrainingStatus(data);
    } catch (err) {
      console.error("Failed to fetch GNN status:", err);
    }
  };

  useEffect(() => {
    loadData();
    loadGNNStatus();
  }, []);

  // Poll GNN status while training
  useEffect(() => {
    let intervalId;
    if (trainingStatus.is_training) {
      intervalId = setInterval(async () => {
        try {
          const res = await fetch(`${BASE_URL}/api/train/status`);
          const data = await res.json();
          setTrainingStatus(data);
          
          if (!data.is_training) {
            // Training finished!
            clearInterval(intervalId);
            loadData(); // reload graph nodes with updated embeddings/community IDs
            
            // Celebrating GNN synchronization
            if (data.is_trained) {
              confetti({
                particleCount: 120,
                spread: 70,
                origin: { y: 0.6 },
                colors: ["#8b5cf6", "#10b981", "#3b82f6"]
              });
            }
          }
        } catch (err) {
          console.error("Polling error:", err);
        }
      }, 2000);
    }
    return () => clearInterval(intervalId);
  }, [trainingStatus.is_training]);

  // Actions
  const handleFindPath = async (source, target) => {
    try {
      const res = await fetch(`${BASE_URL}/api/path?source=${source}&target=${target}`);
      if (!res.ok) throw new Error("Path not found");
      const data = await res.json();
      setPathResult(data);
      setHighlightPath(data.shortest_path);
    } catch (err) {
      console.error(err);
      setPathResult(null);
      setHighlightPath([]);
    }
  };

  const handleGetRecommendations = async (nodeId) => {
    try {
      const res = await fetch(`${BASE_URL}/api/recommendations?node_id=${nodeId}`);
      const data = await res.json();
      setRecommendations(data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleTriggerTrain = async () => {
    try {
      const res = await fetch(`${BASE_URL}/api/train`, { method: "POST" });
      const data = await res.json();
      setTrainingStatus(prev => ({
        ...prev,
        is_training: true,
        logs: [...prev.logs, "Initializing PyTorch GNN Pipeline in background..."]
      }));
    } catch (err) {
      console.error("GNN Training Trigger failed:", err);
    }
  };

  // Node/Edge Creators
  const handleAddNode = async (e) => {
    e.preventDefault();
    setFormMsg({ type: "", text: "" });
    if (!newNode.id || !newNode.name || !newNode.role || !newNode.organization) {
      setFormMsg({ type: "error", text: "Please fill in all fields." });
      return;
    }
    const slug = newNode.name.toLowerCase().replace(/ /g, "_");
    const payload = { ...newNode, id: slug };
    
    try {
      const res = await fetch(`${BASE_URL}/api/node`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Failed to create node");
      
      setFormMsg({ type: "success", text: `Node '${newNode.name}' created successfully.` });
      setNewNode({ id: "", name: "", role: "", organization: "" });
      loadData();
    } catch (err) {
      setFormMsg({ type: "error", text: err.message });
    }
  };

  const handleAddEdge = async (e) => {
    e.preventDefault();
    setFormMsg({ type: "", text: "" });
    if (!newEdge.source || !newEdge.target || !newEdge.type) {
      setFormMsg({ type: "error", text: "Please fill in all relationship fields." });
      return;
    }
    if (newEdge.source === newEdge.target) {
      setFormMsg({ type: "error", text: "Cannot connect a person to themselves." });
      return;
    }

    try {
      const res = await fetch(`${BASE_URL}/api/edge`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newEdge)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Failed to create edge");
      
      setFormMsg({ type: "success", text: `Relationship successfully established.` });
      setNewEdge({ source: "", target: "", weight: 1.0, type: "colleague" });
      loadData();
    } catch (err) {
      setFormMsg({ type: "error", text: err.message });
    }
  };

  // Node selection callback from list (highlighting on the canvas)
  const handleSelectLeaderboardNode = (nodeId) => {
    setHighlightPath([nodeId]);
  };

  const toggleCommunityColoring = () => {
    setColorMode(prev => prev === "community" ? "organization" : "community");
  };

  return (
    <div className="min-h-screen flex flex-col p-4 md:p-6 bg-background max-w-7xl mx-auto select-none">
      {/* Header Bar */}
      <header className="flex flex-col md:flex-row items-center justify-between border-b border-white/8 pb-4 mb-6 gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 flex items-center justify-center shadow-lg shadow-violet-500/25 border border-white/10">
            <Network className="w-5 h-5 text-white" />
          </div>
          <div className="flex flex-col text-left">
            <span className="text-lg font-black tracking-wider text-white uppercase flex items-center gap-2">
              Social Circle AI <span className="text-[9px] font-semibold bg-violet-500/10 text-violet-400 border border-violet-500/20 px-2 py-0.5 rounded-full tracking-normal">GNN platform</span>
            </span>
            <span className="text-[10px] text-slate-400 font-medium">Discover Hidden Human Connections</span>
          </div>
        </div>

        {/* Global Control Status */}
        <div className="flex items-center gap-3 flex-wrap md:flex-nowrap">
          {/* Add Data Collapsible Toggle */}
          <button
            onClick={() => setShowAddForm(prev => !prev)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/10 hover:border-white/20 bg-white/3 text-[10px] font-bold text-slate-300 hover:text-white transition-all shadow-md active:scale-95"
          >
            <PlusCircle className="w-3.5 h-3.5 text-slate-400" />
            {showAddForm ? "Close Graph Builder" : "Graph Editor"}
          </button>

          {/* Sync Trigger Button */}
          <button
            onClick={loadData}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/10 hover:border-white/20 bg-white/3 text-[10px] font-bold text-slate-300 hover:text-white transition-all shadow-md active:scale-95"
            title="Refresh database state"
          >
            <FolderSync className="w-3.5 h-3.5 text-slate-400" />
            Reload Graph
          </button>

          {/* Graph status badge */}
          <div className="glass-panel px-3 py-1.5 rounded-lg border border-white/10 flex items-center gap-2 text-[10px] font-bold text-slate-300 shadow-md">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            API Connected
          </div>
        </div>
      </header>

      {/* Main Collapsible Graph Editor Panel */}
      {showAddForm && (
        <div className="glass-panel border border-white/10 p-5 rounded-2xl mb-6 grid grid-cols-1 md:grid-cols-2 gap-6 text-left relative overflow-hidden shadow-xl animate-fade-in">
          {/* Node Add */}
          <div>
            <span className="text-xs font-bold text-white uppercase tracking-wider block mb-3 border-b border-white/5 pb-2">Create New Person</span>
            <form onSubmit={handleAddNode} className="flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[8px] uppercase font-bold text-slate-500">Name</label>
                  <input
                    type="text"
                    placeholder="E.g. Elon Musk"
                    value={newNode.name}
                    onChange={(e) => setNewNode({ ...newNode, name: e.target.value })}
                    className="glass-input text-xs text-white p-2 rounded-lg"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[8px] uppercase font-bold text-slate-500">Role</label>
                  <input
                    type="text"
                    placeholder="E.g. Founder"
                    value={newNode.role}
                    onChange={(e) => setNewNode({ ...newNode, role: e.target.value })}
                    className="glass-input text-xs text-white p-2 rounded-lg"
                  />
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[8px] uppercase font-bold text-slate-500">Organization</label>
                <input
                  type="text"
                  placeholder="E.g. Tesla / xAI"
                  value={newNode.organization}
                  onChange={(e) => setNewNode({ ...newNode, organization: e.target.value })}
                  className="glass-input text-xs text-white p-2 rounded-lg"
                />
              </div>
              <button
                type="submit"
                className="py-2 px-4 rounded-lg bg-white/5 hover:bg-white/10 border border-white/8 hover:border-white/15 text-xs text-white font-bold transition-all active:scale-95"
              >
                Insert Node
              </button>
            </form>
          </div>

          {/* Edge Add */}
          <div>
            <span className="text-xs font-bold text-white uppercase tracking-wider block mb-3 border-b border-white/5 pb-2">Create Connection Link</span>
            <form onSubmit={handleAddEdge} className="flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[8px] uppercase font-bold text-slate-500">Source Person</label>
                  <select
                    value={newEdge.source}
                    onChange={(e) => setNewEdge({ ...newEdge, source: e.target.value })}
                    className="glass-input text-xs text-white p-2 rounded-lg cursor-pointer"
                  >
                    <option value="" className="bg-black text-slate-500">Select Source</option>
                    {nodes.map(n => (
                      <option key={n.id} value={n.id} className="bg-black text-white">{n.name}</option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[8px] uppercase font-bold text-slate-500">Target Person</label>
                  <select
                    value={newEdge.target}
                    onChange={(e) => setNewEdge({ ...newEdge, target: e.target.value })}
                    className="glass-input text-xs text-white p-2 rounded-lg cursor-pointer"
                  >
                    <option value="" className="bg-black text-slate-500">Select Target</option>
                    {nodes.map(n => (
                      <option key={n.id} value={n.id} className="bg-black text-white">{n.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[8px] uppercase font-bold text-slate-500">Connection Type</label>
                  <select
                    value={newEdge.type}
                    onChange={(e) => setNewEdge({ ...newEdge, type: e.target.value })}
                    className="glass-input text-xs text-white p-2 rounded-lg cursor-pointer"
                  >
                    <option value="colleague" className="bg-black text-white">Colleague</option>
                    <option value="collaborator" className="bg-black text-white">Collaborator</option>
                    <option value="investor" className="bg-black text-white">Investor</option>
                    <option value="friend" className="bg-black text-white">Friend</option>
                    <option value="advisor" className="bg-black text-white">Advisor</option>
                  </select>
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[8px] uppercase font-bold text-slate-500">Weight Strength</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    max="1.0"
                    placeholder="Weight (0.1 - 1.0)"
                    value={newEdge.weight}
                    onChange={(e) => setNewEdge({ ...newEdge, weight: parseFloat(e.target.value) || 1.0 })}
                    className="glass-input text-xs text-white p-2 rounded-lg"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="py-2 px-4 rounded-lg bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-xs text-white font-bold transition-all active:scale-95"
              >
                Add Relationship Edge
              </button>
            </form>
          </div>

          {/* Form Message Feedback */}
          {formMsg.text && (
            <div className={`col-span-1 md:col-span-2 text-center text-xs font-semibold p-2.5 rounded-xl border ${
              formMsg.type === "success" 
                ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400" 
                : "bg-red-500/10 border-red-500/20 text-red-400"
            }`}>
              {formMsg.text}
            </div>
          )}
        </div>
      )}

      {/* Row 1: High Level Dashboard Metrics */}
      <DashboardMetrics metrics={metrics} />

      {/* Row 2: Hero Visual Canvas & Controller Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-10 gap-6 mb-6">
        {/* Left Side: Interactive Canvas Visual Graph Explorer */}
        <div className="lg:col-span-6 flex flex-col min-w-0">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs uppercase tracking-wider font-extrabold text-slate-400 flex items-center gap-1.5">
              <Network className="w-4 h-4 text-accent-green" /> Interactive Graph Canvas
            </span>
            
            {/* Color Mode Select Box */}
            <div className="flex rounded-lg bg-white/5 border border-white/10 p-0.5 text-[9px] font-bold">
              <button
                onClick={() => setColorMode("community")}
                className={`px-2 py-1 rounded-md transition-all ${colorMode === "community" ? "bg-white/10 text-white shadow" : "text-slate-400 hover:text-white"}`}
              >
                Community
              </button>
              <button
                onClick={() => setColorMode("organization")}
                className={`px-2 py-1 rounded-md transition-all ${colorMode === "organization" ? "bg-white/10 text-white shadow" : "text-slate-400 hover:text-white"}`}
              >
                Organization
              </button>
              <button
                onClick={() => setColorMode("centrality")}
                className={`px-2 py-1 rounded-md transition-all ${colorMode === "centrality" ? "bg-white/10 text-white shadow" : "text-slate-400 hover:text-white"}`}
              >
                Centrality Heatmap
              </button>
            </div>
          </div>

          <GraphCanvas 
            nodes={nodes} 
            edges={edges} 
            highlightPath={highlightPath}
            colorMode={colorMode}
            selectedMetric={selectedMetric}
          />
        </div>

        {/* Right Side: Tabbed Analytical Controllers */}
        <div className="lg:col-span-4 flex flex-col h-[660px]">
          {/* Side Tabs Selector */}
          <div className="flex bg-white/3 border border-white/8 p-0.5 rounded-xl text-[10px] font-extrabold uppercase tracking-wide mb-3 shadow-md">
            <button
              onClick={() => { setActiveTab("discovery"); setHighlightPath([]); setPathResult(null); }}
              className={`flex-grow py-2 rounded-lg transition-all flex items-center justify-center gap-1 ${activeTab === "discovery" ? "bg-white/10 text-white shadow" : "text-slate-400 hover:text-white"}`}
            >
              <Compass className="w-3.5 h-3.5" />
              Path Find
            </button>
            <button
              onClick={() => { setActiveTab("influence"); setHighlightPath([]); }}
              className={`flex-grow py-2 rounded-lg transition-all flex items-center justify-center gap-1 ${activeTab === "influence" ? "bg-white/10 text-white shadow" : "text-slate-400 hover:text-white"}`}
            >
              <Award className="w-3.5 h-3.5" />
              Influence
            </button>
            <button
              onClick={() => { setActiveTab("recommend"); setHighlightPath([]); }}
              className={`flex-grow py-2 rounded-lg transition-all flex items-center justify-center gap-1 ${activeTab === "recommend" ? "bg-white/10 text-white shadow" : "text-slate-400 hover:text-white"}`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Link Predict
            </button>
            <button
              onClick={() => { setActiveTab("communities"); setHighlightPath([]); }}
              className={`flex-grow py-2 rounded-lg transition-all flex items-center justify-center gap-1 ${activeTab === "communities" ? "bg-white/10 text-white shadow" : "text-slate-400 hover:text-white"}`}
            >
              <Layers className="w-3.5 h-3.5" />
              Clusters
            </button>
          </div>

          <div className="flex-grow min-h-0">
            {activeTab === "discovery" && (
              <RelationshipFinder
                nodes={nodes}
                onFindPath={handleFindPath}
                pathResult={pathResult}
                clearPath={() => { setPathResult(null); setHighlightPath([]); }}
              />
            )}

            {activeTab === "influence" && (
              <InfluenceDashboard
                centralities={centralities}
                onSelectNode={handleSelectLeaderboardNode}
              />
            )}

            {activeTab === "recommend" && (
              <RecommendationEngine
                nodes={nodes}
                onGetRecommendations={handleGetRecommendations}
                recommendations={recommendations}
                isGNNTrained={trainingStatus.is_trained}
              />
            )}

            {activeTab === "communities" && (
              <CommunityExplorer
                communities={communities}
                colorMode={colorMode}
                onToggleColorMode={toggleCommunityColoring}
              />
            )}
          </div>
        </div>
      </div>

      {/* Row 3: Bottom GNN Training Console Terminal */}
      <div className="w-full">
        <GNNTrainingConsole 
          trainingStatus={trainingStatus} 
          onTriggerTrain={handleTriggerTrain} 
        />
      </div>
    </div>
  );
}
