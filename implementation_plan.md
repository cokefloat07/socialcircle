# Implementation Plan - Social Circle AI Graph Intelligence Platform

This plan outlines the architecture, layout, and implementation steps for building **Social Circle AI**, a production-grade, premium Graph Intelligence Platform designed to discover, visualize, and explain relationship paths, communities, and hidden connections using graph theory and Graph Neural Networks (GNNs).

---

## User Review Required

> [!IMPORTANT]
> **Data & Portability Strategy**
> To make the platform fully functional and immediately runnable without requiring a heavy Neo4j installation, we will build a dual-mode persistence layer:
> 1. **SQLite Backend (Default)**: Immediately active out-of-the-box, storing nodes, edges, user details, and community tags.
> 2. **Neo4j Connector (Optional)**: A configuration-driven module that syncs data to Neo4j if database credentials are provided.
> This ensures that the platform is 100% functional, portable, and responsive during demonstration or local usage.

> [!TIP]
> **GNN Architecture & NumPy/PyTorch Hybrid**
> Since GNN training can be resource-intensive, the backend will feature a background GNN training task. When triggered:
> - PyTorch will train Node2Vec, GraphSAGE, and LightGCN models on the active SQLite graph.
> - A research evaluator will benchmark them against traditional heuristics (Jaccard, Adamic-Adar) using AUC, F1, Precision@K, and Recall@K.
> - Once trained, embeddings are saved as 128-dimensional vectors in the database, allowing real-time similarity query executions via NumPy on the API thread.

---

## Proposed System Architecture

### Monorepo Structure

```
optimised-mutualConnections/
├── backend/
│   ├── main.py                 # FastAPI application and routing entry point
│   ├── db.py                   # SQLite persistence layer and mock tech-network generator
│   ├── graph_analytics.py      # NetworkX integration (BFS, DFS, Dijkstra, Louvain, Centralities)
│   ├── gnn_engine.py           # PyTorch modules (Node2Vec, GraphSAGE, LightGCN, Evaluation)
│   └── requirements.txt        # Python backend dependencies
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── GraphCanvas.jsx          # HTML5 Canvas D3 Graph Visualization (Particles, zoom, drag)
│   │   │   ├── DashboardMetrics.jsx     # Network-wide metrics & density cards
│   │   │   ├── RelationshipFinder.jsx   # Path discovery inputs and step-by-step visual explanations
│   │   │   ├── InfluenceDashboard.jsx   # Centrality leaderboards and connectors analysis
│   │   │   ├── CommunityExplorer.jsx    # Louvain cluster cards & leaders
│   │   │   ├── RecommendationEngine.jsx # GNN link predictor & 'People You May Know'
│   │   │   └── GNNTrainingConsole.jsx   # Train UI, loss curves, and research benchmarking graphs
│   │   ├── App.jsx                      # Main UI hub (Dark Premium, Linear/Palantir aesthetics)
│   │   ├── main.jsx                     # Vite mount point
│   │   └── index.css                    # Tailwind & Glassmorphism design tokens
│   ├── tailwind.config.js
│   ├── package.json
│   └── vite.config.js
├── docker-compose.yml          # Container configuration for full-stack deployment
└── README.md                   # Platform documentation
```

---

## Proposed Changes

### Backend Component

#### [NEW] [db.py](file:///d:/projects/optimised-mutualConnections/backend/db.py)
- Setup SQLite database schema for:
  - `nodes` (id, name, title, company, community_id, avatar_url)
  - `edges` (source, target, weight, type)
  - `embeddings` (node_id, vector_json)
- Generate a rich, default "Tech-Silicon-Valley Network" dataset (50+ nodes, 150+ edges) linking engineers, founders, and VCs across communities:
  - *Vercel/NextJS Core Group*
  - *OpenAI/GNN Researchers*
  - *Neo4j Graph Engineers*
  - *Tech VCs & Founders*
  - *Indie Hackers & Gamers*

#### [NEW] [graph_analytics.py](file:///d:/projects/optimised-mutualConnections/backend/graph_analytics.py)
- Core graph wrapper using **NetworkX**.
- BFS and DFS path visualizers returning step-by-step arrays.
- Dijkstra shortest path and multiple path listings.
- Centrality calculators: Degree, Betweenness, Closeness, Eigenvector, PageRank.
- Community detection: Louvain (default), Label Propagation, Spectral Clustering.
- Heuristic link predictors: Common Neighbors, Jaccard Coefficient, Adamic-Adar, Preferential Attachment.

#### [NEW] [gnn_engine.py](file:///d:/projects/optimised-mutualConnections/backend/gnn_engine.py)
- **Node2Vec**: PyTorch model utilizing random walk generation followed by skip-gram embedding optimization.
- **GraphSAGE**: Two-layer neighborhood aggregator in PyTorch.
- **LightGCN**: Linear propagation layers over normalization adj-matrix in PyTorch.
- **Evaluation Engine**: Train-test split (80/20 of edges). Computes AUC, Precision@K, Recall@K, NDCG, MRR, MAP, Hit Rate, and F1 Score for all algorithms.
- **Link Predictor**: Consine similarity + multilayer perceptron classification to output probabilities and explanations.

#### [NEW] [main.py](file:///d:/projects/optimised-mutualConnections/backend/main.py)
- FastAPI routing with CORS support.
- Routes:
  - `GET /api/graph`: Returns nodes, edges, calculated centralities, and community IDs.
  - `GET /api/path?source={A}&target={B}`: Path search results with explanations.
  - `GET /api/recommendations?node_id={A}`: Jaccard & GNN-based recommendations.
  - `GET /api/communities`: Community clustering metrics & list of leaders.
  - `GET /api/influence`: Centrality list ranked by metrics.
  - `POST /api/train`: Trigger GNN training in a background thread and return active progress logs.
  - `GET /api/train/status`: Get current loss, accuracy metrics, and benchmark evaluation comparison.

---

### Frontend Component

#### [NEW] [tailwind.config.js](file:///d:/projects/optimised-mutualConnections/frontend/tailwind.config.js) & [index.css](file:///d:/projects/optimised-mutualConnections/frontend/src/index.css)
- Implement a Dark Premium Design System (Linear/Vercel/Palantir style):
  - Dark background (`#030303`), slate grays (`#0a0a0a`, `#161616`), glowing accents (Neo4j Green, OpenAI Purple, Vercel White).
  - Glassmorphic panels using standard styling (`backdrop-blur-md bg-white/5 border border-white/10`).
  - Google Font: Inter / Outfit.

#### [NEW] [GraphCanvas.jsx](file:///d:/projects/optimised-mutualConnections/frontend/src/components/GraphCanvas.jsx)
- Custom HTML5 Canvas graph rendering:
  - D3 force simulation (`d3-force`) updating node positions.
  - Render loop drawing nodes, labels, and links.
  - Interactivity: Zoom, Pan, Drag-nodes, and Search highlight.
  - Animations: Flowing energy particles along paths when a specific connection path is selected.
  - Node Coloring: Toggle between Community colors, Centrality heatmap, or GNN clusters.

#### [NEW] [RelationshipFinder.jsx](file:///d:/projects/optimised-mutualConnections/frontend/src/components/RelationshipFinder.jsx)
- Dual selectors to compare paths between Person A and Person B.
- Shows: shortest path steps, degree of separation, alternative paths, and an AI-generated explanation.

#### [NEW] [InfluenceDashboard.jsx](file:///d:/projects/optimised-mutualConnections/frontend/src/components/InfluenceDashboard.jsx)
- Top Influencers leaderboard ranked by PageRank or Betweenness.
- Categorization tags: "Bridge User" (high betweenness, low degree), "Connector" (high degree), "Community Leader" (high pagerank).

#### [NEW] [CommunityExplorer.jsx](file:///d:/projects/optimised-mutualConnections/frontend/src/components/CommunityExplorer.jsx)
- Cards for Louvain communities showing size, density, top keywords, and primary leader.

#### [NEW] [RecommendationEngine.jsx](file:///d:/projects/optimised-mutualConnections/frontend/src/components/RecommendationEngine.jsx)
- User-specific card list showing Jaccard-based recommendations and GNN Link Predictions.
- Explainable AI text block for each recommendation (e.g. *"92% GNN Embedding Match, same Vercel community"*).

#### [NEW] [GNNTrainingConsole.jsx](file:///d:/projects/optimised-mutualConnections/frontend/src/components/GNNTrainingConsole.jsx)
- Training control dashboard. Shows training loss epoch-by-epoch.
- Renders the comparative research table: **Traditional vs Node2Vec vs GraphSAGE vs LightGCN** across metrics (AUC, Precision@K, Recall@K, etc.).

---

## Verification Plan

### Automated Tests
- Write a backend test script (`backend/test_api.py`) to verify pathfinders, GNN training, and database integrity.
- Run: `pytest backend/test_api.py` (we will install `pytest` if needed).

### Manual Verification
- Launch backend on `localhost:8000`.
- Launch frontend on `localhost:5173`.
- Validate path highlighting, particle flow, and tooltips.
- Trigger GNN training and confirm that link prediction probabilities update dynamically based on the newly trained 128D embeddings.
- Inspect design responsiveness and animation frame rates (targeting 60 FPS).
