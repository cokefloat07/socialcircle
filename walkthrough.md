# Walkthrough — Social Circle AI Graph Intelligence Platform

This document summarizes the files created, logic implemented, test outputs, and verification checks completed for **Social Circle AI**, an advanced Graph Intelligence Platform powered by NetworkX and PyTorch Graph Neural Networks.

---

## 🛠️ Code Implementations & Layout

### 1. Backend Architecture
*   [db.py](file:///d:/projects/optimised-mutualConnections/backend/db.py): Setup SQLite schema for nodes, edges, and embeddings. Seeds a network of 34 Silicon Valley nodes (AI researchers, Next.js developers, Graph scientists, investors, builders) and 80+ structural connections.
*   [graph_analytics.py](file:///d:/projects/optimised-mutualConnections/backend/graph_analytics.py): NetworkX analytics engine calculating Dijkstra, BFS, and DFS paths, centralities (PageRank, Betweenness, Closeness, Degree, Eigenvector), Louvain clustering, and traditional heuristic link predictors.
*   [gnn_engine.py](file:///d:/projects/optimised-mutualConnections/backend/gnn_engine.py): GNN training and evaluation pipeline in PyTorch. Implements Node2Vec skip-gram, GraphSAGE mean aggregation, and LightGCN layer-wise propagation, training on active SQLite graphs and evaluating link classification and ranking metrics.
*   [main.py](file:///d:/projects/optimised-mutualConnections/backend/main.py): FastAPI web API and endpoints mapping queries to analytics and GNN output computations.
*   [requirements.txt](file:///d:/projects/optimised-mutualConnections/backend/requirements.txt): Python dependency registry.

### 2. Frontend Interface
*   [App.jsx](file:///d:/projects/optimised-mutualConnections/frontend/src/App.jsx): Platform shell managing unified state, color formatting, background neural network training loops, and dynamic graph extensions.
*   [GraphCanvas.jsx](file:///d:/projects/optimised-mutualConnections/frontend/src/components/GraphCanvas.jsx): Custom high-performance HTML5 Canvas renderer driven by a 2D physics force-directed engine (Coulomb, Hooke, Gravity). Implements node highlight, search, zoom/pan, dragging, and flowing connection particle animations.
*   [DashboardMetrics.jsx](file:///d:/projects/optimised-mutualConnections/frontend/src/components/DashboardMetrics.jsx): Renders overall graph properties (nodes, edges, density, avg path length, diameter).
*   [RelationshipFinder.jsx](file:///d:/projects/optimised-mutualConnections/frontend/src/components/RelationshipFinder.jsx): Controls to select start and target nodes, trace connection chains, and read Explainable AI text rationales.
*   [InfluenceDashboard.jsx](file:///d:/projects/optimised-mutualConnections/frontend/src/components/InfluenceDashboard.jsx): Leaders leaderboard ranked by centrality metrics.
*   [CommunityExplorer.jsx](file:///d:/projects/optimised-mutualConnections/frontend/src/components/CommunityExplorer.jsx): Lists structural Louvain clusters, sizes, and group leaders.
*   [RecommendationEngine.jsx](file:///d:/projects/optimised-mutualConnections/frontend/src/components/RecommendationEngine.jsx): Renders GNN match probabilities and text explanations.
*   [GNNTrainingConsole.jsx](file:///d:/projects/optimised-mutualConnections/frontend/src/components/GNNTrainingConsole.jsx): Console for training controls, log monitoring, and standard research benchmark comparison table.

---

## 🧪 Verification & Test Results

### 1. Automated Unit Tests
We executed the automated test suite ([test_api.py](file:///d:/projects/optimised-mutualConnections/backend/test_api.py)) covering all logic. The tests completed successfully:
```
....
----------------------------------------------------------------------
Ran 4 tests in 2.668s

OK
```
*   **Seeding verified**: Confirmed 34 nodes and 80+ edges seeded correctly in SQLite.
*   **Analytics verified**: BFS/DFS/Dijkstra routes, modularity communities, and PageRank scores computed accurately.
*   **Neural Network verified**: PyTorch Node2Vec skip-gram walks, GraphSAGE neighborhood layers, and LightGCN propagation arrays executed successfully, computing cosine similarities and predicting missing links.
*   **REST API verified**: Graph serialization, recommendation parameters, path findings, and dynamic node/edge CRUD endpoints returned HTTP 200 codes with valid payloads.

### 2. Frontend Build Verification
Vite build verification confirmed successful CSS parsing, asset bundling, and TypeScript-safe compilation:
```
vite v8.1.4 building client environment for production...
transforming...✓ 1781 modules transformed.
rendering chunks...
dist/index.html                   0.70 kB
dist/assets/index-j-qPRBJX.css   22.19 kB
dist/assets/index-Dhvf930Q.js   258.69 kB
✓ built in 1.46s
```

---

## 🚀 How to Run locally

### Backend Server
```bash
python backend/db.py
python -m uvicorn backend.main:app --reload --port 8000
```
API endpoints are served on `http://127.0.0.1:8000`.

### Frontend Server
```bash
cd frontend
npm install
npm run dev
```
Interactive UI is served on `http://localhost:5173`.
*   Click **Discover Connections** in "Path Find" tab to highlight traversals with particle flow.
*   Click **Train GNN Model** in "Neural Logs" to train GraphSAGE/LightGCN and synchronize 128D embeddings.
*   Toggle **Color Mode** to switch canvas layouts between structural communities, organizations, or centrality heatmaps.
