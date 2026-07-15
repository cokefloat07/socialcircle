import React, { useRef, useEffect, useState } from "react";
import { ZoomIn, ZoomOut, RotateCcw, ShieldAlert, Sparkles, Search } from "lucide-react";

export default function GraphCanvas({ 
  nodes, 
  edges, 
  highlightPath = [], 
  colorMode = "community", // "community", "centrality", "organization"
  selectedMetric = "pagerank" // "pagerank", "betweenness", "closeness"
}) {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  
  // Simulation State
  const [simNodes, setSimNodes] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [hoveredNode, setHoveredNode] = useState(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
  
  // Transform State (Zoom / Pan)
  const transformRef = useRef({ x: 0, y: 0, scale: 0.95 });
  const isDraggingCanvasRef = useRef(false);
  const isDraggingNodeRef = useRef(null);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const mousePosRef = useRef({ x: 0, y: 0 });

  // Node community color palette
  const communityColors = {
    1: "#8b5cf6", // OpenAI purple
    2: "#3b82f6", // Vercel blue
    3: "#10b981", // Neo4j green
    4: "#f59e0b", // a16z amber
    5: "#ec4899", // Svelte/Indie pink
    6: "#06b6d4", // Cyan
    7: "#a855f7", // Purple
    8: "#f43f5e", // Rose
    0: "#94a3b8", // Slate
  };

  // Node organization colors (if colorMode == "organization")
  const getOrgColor = (org) => {
    if (org.includes("OpenAI")) return "#8b5cf6";
    if (org.includes("Vercel")) return "#3b82f6";
    if (org.includes("Neo4j")) return "#10b981";
    if (org.includes("a16z") || org.includes("Combinator")) return "#f59e0b";
    if (org.includes("Anthropic")) return "#a855f7";
    return "#64748b"; // Fallback slate
  };

  // Initialize and update simulation nodes
  useEffect(() => {
    if (nodes.length === 0) return;

    // Check if we can reuse existing positions to prevent jumping
    const existingMap = new Map(simNodes.map(n => [n.id, n]));
    
    const width = containerRef.current?.clientWidth || 800;
    const height = containerRef.current?.clientHeight || 500;
    
    const updated = nodes.map(node => {
      const exist = existingMap.get(node.id);
      return {
        ...node,
        // Keep previous coordinates if available, else random spawn near center
        x: exist ? exist.x : width / 2 + (Math.random() - 0.5) * 150,
        y: exist ? exist.y : height / 2 + (Math.random() - 0.5) * 150,
        vx: exist ? exist.vx : 0,
        vy: exist ? exist.vy : 0,
        fx: exist ? exist.fx : null,
        fy: exist ? exist.fy : null
      };
    });

    setSimNodes(updated);
  }, [nodes]);

  // Main Simulation Loop and Render Loop
  useEffect(() => {
    if (simNodes.length === 0) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    let animationFrameId;

    const width = canvas.width = containerRef.current.clientWidth;
    const height = canvas.height = containerRef.current.clientHeight;

    // Edge map for quick lookups
    const idxMap = new Map(simNodes.map((n, i) => [n.id, i]));
    const activeEdges = edges
      .filter(e => idxMap.has(e.source) && idxMap.has(e.target))
      .map(e => ({
        source: idxMap.get(e.source),
        target: idxMap.get(e.target),
        weight: e.weight || 1.0,
        type: e.type
      }));

    // Particle flow state along highlighted path
    let particleOffset = 0;

    const runPhysicsStep = () => {
      const N = simNodes.length;
      
      // 1. Repulsion force between all nodes (Coulomb's Law style)
      const k_r = 2500; // Repulsion constant
      const min_dist = 50;
      for (let i = 0; i < N; i++) {
        const u = simNodes[i];
        for (let j = i + 1; j < N; j++) {
          const v = simNodes[j];
          let dx = v.x - u.x;
          let dy = v.y - u.y;
          if (dx === 0) dx = 0.1; // avoid division by zero
          
          const distSq = dx * dx + dy * dy;
          const dist = Math.sqrt(distSq);
          
          if (dist < 400) {
            const force = k_r / (distSq + min_dist);
            const fx = (dx / dist) * force;
            const fy = (dy / dist) * force;
            
            u.vx -= fx;
            u.vy -= fy;
            v.vx += fx;
            v.vy += fy;
          }
        }
      }

      // 2. Attraction force along active edges (Hooke's Law style)
      const k_a = 0.045; // Spring force constant
      const rest_length = 80;
      for (let i = 0; i < activeEdges.length; i++) {
        const edge = activeEdges[i];
        const u = simNodes[edge.source];
        const v = simNodes[edge.target];
        
        const dx = v.x - u.x;
        const dy = v.y - u.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 0.1;
        
        // Spring attraction/repulsion towards rest length
        const force = k_a * (dist - rest_length) * edge.weight;
        const fx = (dx / dist) * force;
        const fy = (dy / dist) * force;
        
        u.vx += fx;
        u.vy += fy;
        v.vx -= fx;
        v.vy -= fy;
      }

      // 3. Centering force / Gravity
      const centerGravity = 0.012;
      const cx = width / 2;
      const cy = height / 2;
      for (let i = 0; i < N; i++) {
        const node = simNodes[i];
        node.vx += (cx - node.x) * centerGravity;
        node.vy += (cy - node.y) * centerGravity;
      }

      // 4. Update positions with damping
      const damping = 0.82;
      for (let i = 0; i < N; i++) {
        const node = simNodes[i];
        if (node.fx !== null) {
          node.x = node.fx;
          node.y = node.fy;
          node.vx = 0;
          node.vy = 0;
        } else {
          node.vx *= damping;
          node.vy *= damping;
          node.x += node.vx;
          node.y += node.vy;
        }
      }
    };

    const drawGraph = () => {
      ctx.clearRect(0, 0, width, height);
      ctx.save();
      
      // Apply Zoom & Pan
      ctx.translate(transformRef.current.x, transformRef.current.y);
      ctx.scale(transformRef.current.scale, transformRef.current.scale);

      // --- Draw Edges ---
      activeEdges.forEach((edge, idx) => {
        const u = simNodes[edge.source];
        const v = simNodes[edge.target];
        const originalEdge = edges[idx];
        
        const isHighlighted = highlightPath.length > 1 && 
          highlightPath.includes(u.id) && 
          highlightPath.includes(v.id) &&
          Math.abs(highlightPath.indexOf(u.id) - highlightPath.indexOf(v.id)) === 1;

        ctx.beginPath();
        ctx.moveTo(u.x, u.y);
        ctx.lineTo(v.x, v.y);

        if (isHighlighted) {
          ctx.strokeStyle = "rgba(236, 72, 153, 0.85)"; // glowing pink
          ctx.lineWidth = 3.5;
          ctx.shadowBlur = 12;
          ctx.shadowColor = "#ec4899";
        } else {
          ctx.strokeStyle = "rgba(255, 255, 255, 0.06)";
          ctx.lineWidth = 1.2;
          ctx.shadowBlur = 0;
        }
        ctx.stroke();
        ctx.shadowBlur = 0; // reset shadow
      });

      // --- Draw Flowing Particles on Highlighted Path ---
      if (highlightPath.length > 1) {
        particleOffset += 0.08;
        if (particleOffset > 1) particleOffset = 0;

        for (let i = 0; i < highlightPath.length - 1; i++) {
          const srcId = highlightPath[i];
          const dstId = highlightPath[i+1];
          const u = simNodes.find(n => n.id === srcId);
          const v = simNodes.find(n => n.id === dstId);

          if (u && v) {
            // Draw 2 moving particles along the link
            for (let pIdx = 0; pIdx < 2; pIdx++) {
              const t = (particleOffset + pIdx * 0.5) % 1.0;
              const px = u.x + (v.x - u.x) * t;
              const py = u.y + (v.y - u.y) * t;
              
              ctx.beginPath();
              ctx.arc(px, py, 4.5, 0, 2 * Math.PI);
              ctx.fillStyle = "#ec4899";
              ctx.shadowColor = "#ec4899";
              ctx.shadowBlur = 10;
              ctx.fill();
              ctx.shadowBlur = 0;
            }
          }
        }
      }

      // --- Draw Nodes ---
      simNodes.forEach(node => {
        const isSearched = searchQuery !== "" && 
          (node.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
           node.organization.toLowerCase().includes(searchQuery.toLowerCase()) ||
           node.role.toLowerCase().includes(searchQuery.toLowerCase()));

        const isHighlightedInPath = highlightPath.includes(node.id);
        const radius = isHighlightedInPath ? 14 : (isSearched ? 13 : 9);

        // Determine coloring
        let fillStyle = "#64748b";
        if (colorMode === "community") {
          fillStyle = communityColors[node.community_id] || "#94a3b8";
        } else if (colorMode === "organization") {
          fillStyle = getOrgColor(node.organization);
        } else if (colorMode === "centrality") {
          // Heatmap representing selected metric value
          const metricVal = node[selectedMetric] || 0.0;
          // Scale metricVal to color
          // We normalize around a standard high/low limit for visualization contrast
          const normalized = Math.min(1.0, metricVal * 8);
          fillStyle = `interpolateRedOrOrange` 
          // Custom color interpolate: cyan (low) to deep purple/pink (high)
          fillStyle = `rgba(${Math.floor(60 + normalized * 195)}, 45, ${Math.floor(200 - normalized * 120)}, 0.95)`;
        }

        ctx.beginPath();
        ctx.arc(node.x, node.y, radius, 0, 2 * Math.PI);
        ctx.fillStyle = fillStyle;
        
        // Node Border Glows
        if (isHighlightedInPath) {
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 3;
          ctx.shadowBlur = 15;
          ctx.shadowColor = "#ec4899";
        } else if (isSearched) {
          ctx.strokeStyle = "#00f2fe";
          ctx.lineWidth = 2.5;
          ctx.shadowBlur = 10;
          ctx.shadowColor = "#00f2fe";
        } else {
          ctx.strokeStyle = "rgba(0, 0, 0, 0.4)";
          ctx.lineWidth = 1.5;
          ctx.shadowBlur = 0;
        }
        
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0; // reset

        // Draw Labels
        ctx.fillStyle = isHighlightedInPath ? "#ffffff" : (isSearched ? "#00f2fe" : "#cbd5e1");
        ctx.font = isHighlightedInPath ? "bold 11px Inter" : (isSearched ? "bold 11px Inter" : "400 10px Inter");
        ctx.textAlign = "center";
        
        // Drop shadow for text labels to improve readability
        ctx.shadowColor = "rgba(0, 0, 0, 0.8)";
        ctx.shadowBlur = 4;
        ctx.fillText(node.name, node.x, node.y + radius + 13);
        ctx.font = "300 8px Inter";
        ctx.fillStyle = "#64748b";
        ctx.fillText(node.organization, node.x, node.y + radius + 21);
        ctx.shadowBlur = 0;
      });

      ctx.restore();
    };

    const loop = () => {
      runPhysicsStep();
      drawGraph();
      animationFrameId = requestAnimationFrame(loop);
    };

    loop();

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [simNodes, edges, highlightPath, colorMode, selectedMetric, searchQuery]);

  // Interactive controls: Dragging and Hovering
  const getMousePos = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    const clientX = e.clientX || (e.touches && e.touches[0].clientX) || 0;
    const clientY = e.clientY || (e.touches && e.touches[0].clientY) || 0;
    return {
      x: clientX - rect.left,
      y: clientY - rect.top
    };
  };

  const toGraphCoords = (canvasPos) => {
    const t = transformRef.current;
    return {
      x: (canvasPos.x - t.x) / t.scale,
      y: (canvasPos.y - t.y) / t.scale
    };
  };

  const handleMouseDown = (e) => {
    const mousePos = getMousePos(e);
    mousePosRef.current = mousePos;
    
    const graphPos = toGraphCoords(mousePos);
    
    // Check if clicked a node
    let clickedNode = null;
    for (let i = 0; i < simNodes.length; i++) {
      const node = simNodes[i];
      const dx = graphPos.x - node.x;
      const dy = graphPos.y - node.y;
      if (dx * dx + dy * dy < 225) { // 15px radius click zone
        clickedNode = node;
        break;
      }
    }

    if (clickedNode) {
      isDraggingNodeRef.current = clickedNode;
      clickedNode.fx = graphPos.x;
      clickedNode.fy = graphPos.y;
    } else {
      isDraggingCanvasRef.current = true;
      dragStartRef.current = {
        x: mousePos.x - transformRef.current.x,
        y: mousePos.y - transformRef.current.y
      };
    }
  };

  const handleMouseMove = (e) => {
    const mousePos = getMousePos(e);
    mousePosRef.current = mousePos;
    const graphPos = toGraphCoords(mousePos);

    if (isDraggingNodeRef.current) {
      const node = isDraggingNodeRef.current;
      node.fx = graphPos.x;
      node.fy = graphPos.y;
    } else if (isDraggingCanvasRef.current) {
      transformRef.current = {
        ...transformRef.current,
        x: mousePos.x - dragStartRef.current.x,
        y: mousePos.y - dragStartRef.current.y
      };
    } else {
      // Hover detection
      let hovered = null;
      for (let i = 0; i < simNodes.length; i++) {
        const node = simNodes[i];
        const dx = graphPos.x - node.x;
        const dy = graphPos.y - node.y;
        if (dx * dx + dy * dy < 225) {
          hovered = node;
          break;
        }
      }
      setHoveredNode(hovered);
      if (hovered) {
        setTooltipPos({ x: mousePos.x + 15, y: mousePos.y + 15 });
      }
    }
  };

  const handleMouseUp = () => {
    if (isDraggingNodeRef.current) {
      isDraggingNodeRef.current.fx = null;
      isDraggingNodeRef.current.fy = null;
      isDraggingNodeRef.current = null;
    }
    isDraggingCanvasRef.current = false;
  };

  const handleWheel = (e) => {
    e.preventDefault();
    const mousePos = getMousePos(e);
    const graphPos = toGraphCoords(mousePos);
    
    const zoomFactor = 1.1;
    let newScale = transformRef.current.scale;
    if (e.deltaY < 0) {
      newScale *= zoomFactor;
    } else {
      newScale /= zoomFactor;
    }
    
    // Clamp zoom scale
    newScale = Math.max(0.2, Math.min(3.0, newScale));
    
    // Zoom centered on cursor
    transformRef.current = {
      scale: newScale,
      x: mousePos.x - graphPos.x * newScale,
      y: mousePos.y - graphPos.y * newScale
    };
  };

  const resetZoom = () => {
    transformRef.current = { x: 0, y: 0, scale: 0.95 };
    // Gently pull node positions towards canvas size center
    const width = containerRef.current.clientWidth;
    const height = containerRef.current.clientHeight;
    setSimNodes(prev => prev.map(n => ({
      ...n,
      vx: (width/2 - n.x)*0.1,
      vy: (height/2 - n.y)*0.1
    })));
  };

  const adjustScale = (multiplier) => {
    const width = containerRef.current.clientWidth;
    const height = containerRef.current.clientHeight;
    const graphCenter = toGraphCoords({ x: width/2, y: height/2 });
    
    let newScale = transformRef.current.scale * multiplier;
    newScale = Math.max(0.2, Math.min(3.0, newScale));

    transformRef.current = {
      scale: newScale,
      x: width/2 - graphCenter.x * newScale,
      y: height/2 - graphCenter.y * newScale
    };
  };

  return (
    <div className="relative w-full h-[620px] rounded-2xl overflow-hidden glass-panel border border-white/8 shadow-2xl flex flex-col">
      {/* Search and Coloring Mode Overlay Header */}
      <div className="absolute top-4 left-4 right-4 z-10 flex flex-col md:flex-row gap-3 pointer-events-none">
        {/* Search */}
        <div className="glass-panel px-3 py-1.5 rounded-xl border border-white/10 flex items-center gap-2 shadow-lg pointer-events-auto w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search network (guillermo, openai...)"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="bg-transparent border-none text-xs text-white placeholder-slate-500 w-full focus:outline-none"
          />
        </div>

        {/* Legend / Info bar */}
        <div className="flex gap-2 pointer-events-auto ml-auto">
          <div className="glass-panel px-3 py-2 rounded-xl text-[10px] text-slate-400 flex items-center gap-4">
            <span className="flex items-center gap-1"><Sparkles className="w-3 h-3 text-pink-400" /> Drag to arrange</span>
            <span className="flex items-center gap-1"><RotateCcw className="w-3 h-3 text-cyan-400" /> Scroll to zoom</span>
          </div>
        </div>
      </div>

      {/* Floating Canvas Action Controls */}
      <div className="absolute bottom-4 right-4 z-10 flex flex-col gap-2 pointer-events-auto">
        <button
          onClick={() => adjustScale(1.2)}
          className="p-2.5 rounded-xl glass-panel text-slate-300 hover:text-white border hover:border-white/20 shadow-lg"
          title="Zoom In"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <button
          onClick={() => adjustScale(0.8)}
          className="p-2.5 rounded-xl glass-panel text-slate-300 hover:text-white border hover:border-white/20 shadow-lg"
          title="Zoom Out"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <button
          onClick={resetZoom}
          className="p-2.5 rounded-xl glass-panel text-slate-300 hover:text-white border hover:border-white/20 shadow-lg"
          title="Recenter Camera"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>

      {/* Interactive Legend Left Side Bottom */}
      <div className="absolute bottom-4 left-4 z-10 glass-panel px-3 py-2.5 rounded-xl border border-white/8 text-[10px] text-slate-400 flex flex-col gap-2 max-w-xs shadow-lg">
        <span className="font-semibold text-white uppercase tracking-wider mb-1">Color Mode: {colorMode.toUpperCase()}</span>
        {colorMode === "community" && (
          <div className="grid grid-cols-2 gap-x-3 gap-y-1">
            <span className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 rounded-full bg-[#8b5cf6]" /> OpenAI Circle</span>
            <span className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 rounded-full bg-[#3b82f6]" /> Vercel / UI</span>
            <span className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 rounded-full bg-[#10b981]" /> Neo4j / Graph</span>
            <span className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 rounded-full bg-[#f59e0b]" /> Investors / VCs</span>
            <span className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 rounded-full bg-[#ec4899]" /> Indie Builders</span>
          </div>
        )}
        {colorMode === "organization" && (
          <div className="flex flex-wrap gap-2">
            <span className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 rounded-full bg-[#8b5cf6]" /> OpenAI</span>
            <span className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 rounded-full bg-[#3b82f6]" /> Vercel</span>
            <span className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 rounded-full bg-[#10b981]" /> Neo4j</span>
            <span className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 rounded-full bg-[#f59e0b]" /> a16z/YC</span>
            <span className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 rounded-full bg-[#a855f7]" /> Anthropic</span>
          </div>
        )}
        {colorMode === "centrality" && (
          <div className="flex flex-col gap-1">
            <span className="text-slate-400 capitalize">Metric: {selectedMetric}</span>
            <div className="flex items-center gap-2 mt-1">
              <span>Low</span>
              <div className="h-2 w-28 bg-gradient-to-r from-[rgba(60,45,200,0.9)] to-[rgba(255,45,80,0.9)] rounded" />
              <span>High Influence</span>
            </div>
          </div>
        )}
      </div>

      {/* Main Canvas Node */}
      <div ref={containerRef} className="w-full flex-grow relative bg-[#040406]">
        <canvas
          ref={canvasRef}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onWheel={handleWheel}
          className="absolute inset-0 block cursor-grab active:cursor-grabbing"
        />

        {/* Hover Tooltip Popup (Glassmorphic) */}
        {hoveredNode && (
          <div
            style={{ left: tooltipPos.x, top: tooltipPos.y }}
            className="absolute z-20 pointer-events-none p-3.5 rounded-xl glass-panel text-left flex flex-col gap-1 shadow-2xl border border-white/12 max-w-xs transition-all duration-75"
          >
            <div className="flex items-center gap-2 mb-1">
              <img 
                src={hoveredNode.avatar_url} 
                alt={hoveredNode.name}
                className="w-7 h-7 rounded-full border border-white/20"
              />
              <div className="flex flex-col">
                <span className="text-xs font-bold text-white leading-tight">{hoveredNode.name}</span>
                <span className="text-[9px] text-slate-400">{hoveredNode.organization}</span>
              </div>
            </div>
            
            <div className="border-t border-white/5 pt-1.5 mt-1 flex flex-col gap-1 text-[9px] text-slate-300">
              <span className="text-[10px] font-semibold text-slate-100">{hoveredNode.role}</span>
              <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 mt-1">
                <span>PageRank: <strong className="text-accent-green">{hoveredNode.pagerank?.toFixed(3)}</strong></span>
                <span>Betweenness: <strong className="text-accent-purple">{hoveredNode.betweenness?.toFixed(3)}</strong></span>
                <span>Closeness: <strong className="text-accent-blue">{hoveredNode.closeness?.toFixed(3)}</strong></span>
                <span>Degree: <strong className="text-amber-400">{hoveredNode.degree?.toFixed(3)}</strong></span>
              </div>
              <span className="text-[8px] text-slate-500 mt-1 capitalize">Role Archetype: <strong className="text-slate-400">{hoveredNode.category}</strong></span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
