# Social Circle AI — Discover Hidden Human Connections

**Social Circle AI** is a production-grade, premium Graph Intelligence Platform designed to discover, analyze, explain, and visualize complex human social networks. By combining traditional graph theory heuristics with state-of-the-art **Graph Neural Networks (GNNs)**, the platform transitions simple node-link maps into a highly predictive intelligence asset.

---

## 🚀 Key Features

*   **Relationship Discovery**: Computes Dijkstra shortest path, BFS paths, DFS paths, and multiple alternative paths between any two individuals, with complete **Explainable AI (XAI)** step-by-step rationales.
*   **Degree of Separation Engine**: Calculates exact network distances and connection weights, highlighting 1st, 2nd, 3rd, and Nth degree proximity.
*   **Influence Analysis**: PageRank, Betweenness, Closeness, and Degree centrality dashboards to identify connectors (high degree), bridge users (high betweenness), and structural community leaders.
*   **Louvain Community Explorer**: Structural cluster grouping utilizing Louvain modularity optimization to detect college, professional, startup, and special-interest communities.
*   **GNN Link Prediction**: Leverages PyTorch-trained Node2Vec, GraphSAGE, and LightGCN models to compute connection likelihood, hidden bridges, and recommend missing links.
*   **Neural Training Console & Research Benchmarking**: An active console to trigger GNN training, monitor epoch loss, and view research tables evaluating algorithms across Precision@K, Recall@K, NDCG, MRR, MAP, Hit Rate, and ROC-AUC.
*   **Interactive 2D HTML5 Canvas Visualizer**: GPU-accelerated 60 FPS rendering driven by a custom physics force-directed engine featuring zoom, pan, node dragging, and flowing particle streams tracing highlighted connection paths.

---

## 🛠️ Technology Stack

*   **Frontend**: React (Vite), Tailwind CSS, Framer Motion, Canvas API, Lucide Icons, Canvas Confetti.
*   **Backend**: FastAPI, Python.
*   **Database**: SQLite (built-in portability for node, edge, and GNN embedding storage).
*   **Graph Science & ML**: NetworkX, PyTorch, NumPy, SciPy, Scikit-Learn.
*   **DevOps & Containers**: Docker, Docker Compose.

---

## 🧠 Machine Learning Engine & Mathematical Foundations

### 1. Node2Vec
Generates random walks starting from each node to convert the graph structure into sequences of nodes. A Skip-Gram neural network optimizes embeddings $f(u)$ by maximizing neighborhood occurrence probabilities:
$$\max_f \sum_{u \in V} \log P(N_s(u) | f(u))$$

### 2. GraphSAGE
Performs neighborhood aggregation of localized features:
$$h_{N(v)}^{(k)} = \text{Mean}(\{ h_u^{(k-1)}, \forall u \in N(v) \})$$
$$h_v^{(k)} = \text{ReLU}\left( W_1^{(k)} \cdot h_v^{(k-1)} + W_2^{(k)} \cdot h_{N(v)}^{(k)} \right)$$

### 3. LightGCN
A simplified GCN designed for collaborative filtering and recommendation, which removes feature transformations and non-linear activations:
$$e_v^{(k+1)} = \sum_{u \in N(v)} \frac{1}{\sqrt{|N(v)|}\sqrt{|N(u)|}} e_u^{(k)}$$
$$e_v = \frac{1}{K+1} \sum_{k=0}^K e_v^{(k)}$$

---

## 🏁 Local Installation & Quick Start

### 1. Prerequisites
Ensure you have Python 3.10+ and Node.js v20+ installed on your system.

### 2. Startup Backend
Navigate to the root directory and activate the python backend:
```bash
# Setup SQLite and seed initial 35-person tech-founder database
python backend/db.py

# Launch FastAPI development server
python -m uvicorn backend.main:app --reload --port 8000
```
FastAPI docs will be available at [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs).

### 3. Startup Frontend
In another terminal, navigate to the `frontend` subfolder:
```bash
cd frontend
npm install
npm run dev
```
Open [http://localhost:5173](http://localhost:5173) in your browser.

---

## 🧪 Run Automated Tests
A suite of unit tests covers backend data seeding, NetworkX pathfinding, Louvain community detection, centralities, and PyTorch GNN training loop execution:
```bash
python backend/test_api.py
```

---

## 🐳 Docker Container Orchestration
Build and run the entire fullstack platform inside Docker containers using Docker Compose:
```bash
docker-compose up --build
```
*   **Frontend**: Port `80` (Nginx serving static assets)
*   **Backend API**: Port `8000`
