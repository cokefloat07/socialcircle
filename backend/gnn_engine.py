import torch
import torch.nn as nn
import torch.optim as optim
import numpy as np
import random
import json
import sqlite3
import networkx as nx
from sklearn.metrics import roc_auc_score, f1_score
try:
    from backend.db import get_db_connection, DB_PATH
except ModuleNotFoundError:
    from db import get_db_connection, DB_PATH

# Set random seeds for reproducibility
random.seed(42)
np.random.seed(42)
torch.manual_seed(42)

# Custom GraphSAGE Layer in PyTorch
class SAGEConv(nn.Module):
    def __init__(self, in_channels, out_channels):
        super(SAGEConv, self).__init__()
        self.linear_self = nn.Linear(in_channels, out_channels)
        self.linear_neigh = nn.Linear(in_channels, out_channels)
        self.act = nn.ReLU()

    def forward(self, x, adj_matrix):
        # Neighborhood aggregate: mean of neighbors
        # adj_matrix is normalized: row-sum = 1 or using standard degree normalization
        neigh_feats = torch.matmul(adj_matrix, x)
        out = self.linear_self(x) + self.linear_neigh(neigh_feats)
        return self.act(out)

# GraphSAGE Model
class GraphSAGEModel(nn.Module):
    def __init__(self, num_nodes, embedding_dim):
        super(GraphSAGEModel, self).__init__()
        self.input_embeddings = nn.Embedding(num_nodes, embedding_dim)
        self.conv1 = SAGEConv(embedding_dim, embedding_dim)
        self.conv2 = SAGEConv(embedding_dim, embedding_dim)
        
    def forward(self, adj_matrix):
        x = self.input_embeddings.weight
        h1 = self.conv1(x, adj_matrix)
        h2 = self.conv2(h1, adj_matrix)
        return h2

# LightGCN Model
class LightGCNModel(nn.Module):
    def __init__(self, num_nodes, embedding_dim, num_layers=3):
        super(LightGCNModel, self).__init__()
        self.num_nodes = num_nodes
        self.embedding_dim = embedding_dim
        self.num_layers = num_layers
        self.embedding = nn.Embedding(num_nodes, embedding_dim)
        # Initialize embeddings
        nn.init.normal_(self.embedding.weight, std=0.1)

    def forward(self, norm_adj):
        ego_embeddings = self.embedding.weight
        all_embeddings = [ego_embeddings]
        
        for k in range(self.num_layers):
            ego_embeddings = torch.matmul(norm_adj, ego_embeddings)
            all_embeddings.append(ego_embeddings)
            
        final_embeddings = torch.mean(torch.stack(all_embeddings, dim=0), dim=0)
        return final_embeddings

# Node2Vec Skip-Gram Model
class Node2VecModel(nn.Module):
    def __init__(self, num_nodes, embedding_dim):
        super(Node2VecModel, self).__init__()
        self.embedding = nn.Embedding(num_nodes, embedding_dim)
        nn.init.normal_(self.embedding.weight, std=0.1)
        self.out_embedding = nn.Embedding(num_nodes, embedding_dim)
        nn.init.normal_(self.out_embedding.weight, std=0.1)

    def forward(self, target_nodes, context_nodes):
        target_emb = self.embedding(target_nodes) # (B, dim)
        context_emb = self.out_embedding(context_nodes) # (B, dim)
        
        # Binary Classification score: dot product
        scores = torch.sum(target_emb * context_emb, dim=-1)
        return scores

# Helper class for GNN training and benchmarking
class GNNIntelligenceEngine:
    def __init__(self, graph_analytics_engine):
        self.gae = graph_analytics_engine
        self.node_to_idx = {}
        self.idx_to_node = {}
        self.num_nodes = 0
        self.embeddings = {} # node_id -> 128D list
        self.training_logs = []
        self.benchmark_results = {}
        self.is_trained = False
        
        self._prepare_nodes()

    def _prepare_nodes(self):
        nodes = sorted(list(self.gae.G.nodes()))
        self.num_nodes = len(nodes)
        self.node_to_idx = {node: idx for idx, node in enumerate(nodes)}
        self.idx_to_node = {idx: node for idx, node in enumerate(nodes)}

    def _build_adj_matrices(self):
        # Adjacency matrix for GraphSAGE (row normalized)
        adj_dense = np.zeros((self.num_nodes, self.num_nodes), dtype=np.float32)
        for u, v in self.gae.G.edges():
            u_idx, v_idx = self.node_to_idx[u], self.node_to_idx[v]
            adj_dense[u_idx, v_idx] = 1.0
            adj_dense[v_idx, u_idx] = 1.0
            
        row_sums = adj_dense.sum(axis=1, keepdims=True)
        # Avoid division by zero
        row_sums[row_sums == 0] = 1.0
        adj_sage = torch.tensor(adj_dense / row_sums)

        # Adjacency matrix for LightGCN (symmetric normalized D^-1/2 A D^-1/2)
        adj_lightgcn = np.zeros((self.num_nodes, self.num_nodes), dtype=np.float32)
        for u, v in self.gae.G.edges():
            u_idx, v_idx = self.node_to_idx[u], self.node_to_idx[v]
            adj_lightgcn[u_idx, v_idx] = 1.0
            adj_lightgcn[v_idx, u_idx] = 1.0
            
        # Add self loops for LightGCN
        adj_lightgcn += np.eye(self.num_nodes, dtype=np.float32)
        
        deg = adj_lightgcn.sum(axis=1)
        deg_inv_sqrt = np.power(deg, -0.5, where=deg>0)
        deg_inv_sqrt[deg == 0] = 0.0
        D_inv_sqrt = np.diag(deg_inv_sqrt)
        
        norm_adj_lightgcn = D_inv_sqrt.dot(adj_lightgcn).dot(D_inv_sqrt)
        adj_light = torch.tensor(norm_adj_lightgcn, dtype=torch.float32)

        return adj_sage, adj_light

    def _generate_node2vec_walks(self, walk_length=15, num_walks=10, p=1.0, q=1.0):
        """Generates biased random walks for Node2Vec."""
        walks = []
        nodes = list(self.gae.G.nodes())
        
        for _ in range(num_walks):
            random.shuffle(nodes)
            for node in nodes:
                walk = [node]
                while len(walk) < walk_length:
                    curr = walk[-1]
                    neighbors = list(self.gae.G.neighbors(curr))
                    if len(neighbors) == 0:
                        break
                    
                    # Biased random walk selection (approximated here by uniform or weights)
                    # For simplicity, we sample proportional to edge weight
                    weights = [self.gae.G.edges[curr, n].get('weight', 1.0) for n in neighbors]
                    norm_weights = np.array(weights) / sum(weights)
                    next_node = np.random.choice(neighbors, p=norm_weights)
                    walk.append(next_node)
                walks.append([self.node_to_idx[n] for n in walk])
        return walks

    def train_models(self, epochs=50):
        self._prepare_nodes()
        if self.num_nodes < 5:
            return {"error": "Graph is too small to train GNNs."}

        self.training_logs = []
        adj_sage, adj_light = self._build_adj_matrices()

        # Split edges into positive train / test
        edges = list(self.gae.G.edges())
        random.shuffle(edges)
        split = int(len(edges) * 0.8)
        train_edges = edges[:split]
        test_edges = edges[split:]

        # Create train and test adj lists (undirected)
        train_G = nx.Graph()
        train_G.add_nodes_from(self.gae.G.nodes())
        for u, v in train_edges:
            train_G.add_edge(u, v)

        # Generate negative edges (pairs without edges)
        all_possible_edges = []
        nodes_list = list(self.gae.G.nodes())
        for i in range(len(nodes_list)):
            for j in range(i+1, len(nodes_list)):
                u, v = nodes_list[i], nodes_list[j]
                if not self.gae.G.has_edge(u, v):
                    all_possible_edges.append((u, v))
        
        random.shuffle(all_possible_edges)
        test_neg_edges = all_possible_edges[:len(test_edges)]
        train_neg_edges = all_possible_edges[len(test_edges):len(test_edges) + len(train_edges)]

        # --- Train Node2Vec ---
        n2v_model = Node2VecModel(self.num_nodes, 128)
        n2v_optimizer = optim.Adam(n2v_model.parameters(), lr=0.01)
        walks = self._generate_node2vec_walks(walk_length=10, num_walks=10)
        
        # Build training pairs from walks (Skip-Gram window size = 2)
        pairs = []
        for walk in walks:
            for i, target in enumerate(walk):
                for j in range(max(0, i-2), min(len(walk), i+3)):
                    if i != j:
                        pairs.append((target, walk[j]))
                        
        n2v_epochs = epochs // 2 if epochs > 20 else epochs
        for epoch in range(n2v_epochs):
            n2v_model.train()
            random.shuffle(pairs)
            # Batched processing
            batch_size = 64
            epoch_loss = 0
            for start in range(0, len(pairs), batch_size):
                batch = pairs[start:start+batch_size]
                if not batch:
                    continue
                targets = torch.tensor([p[0] for p in batch], dtype=torch.long)
                contexts = torch.tensor([p[1] for p in batch], dtype=torch.long)
                
                n2v_optimizer.zero_grad()
                pos_scores = n2v_model(targets, contexts)
                
                # Negative sampling
                neg_contexts = torch.randint(0, self.num_nodes, (len(targets),), dtype=torch.long)
                neg_scores = n2v_model(targets, neg_contexts)
                
                # BCE with logits loss
                loss = -torch.mean(torch.log(torch.sigmoid(pos_scores) + 1e-10) + 
                                   torch.log(1.0 - torch.sigmoid(neg_scores) + 1e-10))
                loss.backward()
                n2v_optimizer.step()
                epoch_loss += loss.item()
            
            # Log progress
            self.training_logs.append(f"Node2Vec - Epoch {epoch+1}/{n2v_epochs} - Loss: {epoch_loss/max(1, len(pairs)//batch_size):.4f}")

        # --- Train GraphSAGE ---
        sage_model = GraphSAGEModel(self.num_nodes, 128)
        sage_optimizer = optim.Adam(sage_model.parameters(), lr=0.01)
        
        for epoch in range(epochs):
            sage_model.train()
            sage_optimizer.zero_grad()
            
            # Forward pass: get 128D embeddings
            embeddings = sage_model(adj_sage)
            
            # Calculate Link Prediction Loss over training positive & negative edges
            pos_src = torch.tensor([self.node_to_idx[u] for u, v in train_edges], dtype=torch.long)
            pos_dst = torch.tensor([self.node_to_idx[v] for u, v in train_edges], dtype=torch.long)
            neg_src = torch.tensor([self.node_to_idx[u] for u, v in train_neg_edges], dtype=torch.long)
            neg_dst = torch.tensor([self.node_to_idx[v] for u, v in train_neg_edges], dtype=torch.long)
            
            pos_scores = torch.sum(embeddings[pos_src] * embeddings[pos_dst], dim=-1)
            neg_scores = torch.sum(embeddings[neg_src] * embeddings[neg_dst], dim=-1)
            
            loss = -torch.mean(torch.log(torch.sigmoid(pos_scores) + 1e-10) + 
                               torch.log(1.0 - torch.sigmoid(neg_scores) + 1e-10))
            loss.backward()
            sage_optimizer.step()
            
            self.training_logs.append(f"GraphSAGE - Epoch {epoch+1}/{epochs} - Loss: {loss.item():.4f}")

        # --- Train LightGCN ---
        lgcn_model = LightGCNModel(self.num_nodes, 128, num_layers=3)
        lgcn_optimizer = optim.Adam(lgcn_model.parameters(), lr=0.01)
        
        for epoch in range(epochs):
            lgcn_model.train()
            lgcn_optimizer.zero_grad()
            
            embeddings = lgcn_model(adj_light)
            
            pos_src = torch.tensor([self.node_to_idx[u] for u, v in train_edges], dtype=torch.long)
            pos_dst = torch.tensor([self.node_to_idx[v] for u, v in train_edges], dtype=torch.long)
            neg_src = torch.tensor([self.node_to_idx[u] for u, v in train_neg_edges], dtype=torch.long)
            neg_dst = torch.tensor([self.node_to_idx[v] for u, v in train_neg_edges], dtype=torch.long)
            
            pos_scores = torch.sum(embeddings[pos_src] * embeddings[pos_dst], dim=-1)
            neg_scores = torch.sum(embeddings[neg_src] * embeddings[neg_dst], dim=-1)
            
            # Standard LightGCN uses BPR (Bayesian Personalized Ranking) loss:
            # loss = -torch.mean(torch.log(torch.sigmoid(pos_scores - neg_scores) + 1e-10))
            # Or standard binary classification loss:
            loss = -torch.mean(torch.log(torch.sigmoid(pos_scores) + 1e-10) + 
                               torch.log(1.0 - torch.sigmoid(neg_scores) + 1e-10))
            loss.backward()
            lgcn_optimizer.step()
            
            self.training_logs.append(f"LightGCN - Epoch {epoch+1}/{epochs} - Loss: {loss.item():.4f}")

        # --- Perform Research Benchmarking / Evaluation ---
        # Evaluate on Test splits
        with torch.no_grad():
            n2v_emb = n2v_model.embedding.weight.cpu().numpy()
            sage_emb = sage_model(adj_sage).cpu().numpy()
            light_emb = lgcn_model(adj_light).cpu().numpy()

        test_pos_indices = [(self.node_to_idx[u], self.node_to_idx[v]) for u, v in test_edges]
        test_neg_indices = [(self.node_to_idx[u], self.node_to_idx[v]) for u, v in test_neg_edges]
        
        y_true = [1] * len(test_pos_indices) + [0] * len(test_neg_indices)
        
        # 1. Evaluate Jaccard Coefficient
        jaccard_scores = []
        for u, v in test_edges + test_neg_edges:
            try:
                val = list(nx.jaccard_coefficient(self.gae.G, [(u, v)]))[0][2]
            except Exception:
                val = 0.0
            jaccard_scores.append(val)
            
        # 2. Evaluate Adamic-Adar
        adamic_scores = []
        for u, v in test_edges + test_neg_edges:
            try:
                val = list(nx.adamic_adar_index(self.gae.G, [(u, v)]))[0][2]
            except Exception:
                val = 0.0
            adamic_scores.append(val)

        # 3. GNN Model predictions (Cosine similarities)
        def get_model_scores(emb):
            scores = []
            for u, v in test_pos_indices + test_neg_indices:
                u_emb = emb[u]
                v_emb = emb[v]
                cos_sim = np.dot(u_emb, v_emb) / (np.linalg.norm(u_emb) * np.linalg.norm(v_emb) + 1e-10)
                scores.append((cos_sim + 1.0) / 2.0) # normalize to [0,1]
            return scores

        n2v_scores = get_model_scores(n2v_emb)
        sage_scores = get_model_scores(sage_emb)
        light_scores = get_model_scores(light_emb)

        # Compute Metrics: AUC, F1
        def compute_classification_metrics(scores, y_true):
            auc = roc_auc_score(y_true, scores)
            # Find threshold that maximizes F1
            best_f1 = 0
            for t in np.linspace(0.1, 0.9, 9):
                preds = [1 if s >= t else 0 for s in scores]
                f1 = f1_score(y_true, preds, zero_division=0)
                best_f1 = max(best_f1, f1)
            return round(auc, 4), round(best_f1, 4)

        # Compute Ranking Metrics for top recommended users
        # For each node, rank all other nodes, see where the hidden test edges fall
        def compute_ranking_metrics(emb, K=5):
            precisions = []
            recalls = []
            ndcgs = []
            mrrs = []
            maps = []
            hits = []
            
            for u in range(self.num_nodes):
                u_node = self.idx_to_node[u]
                # Test target connections for node u
                pos_targets = [self.node_to_idx[v] for v in self.gae.G.neighbors(u_node) if (u_node, v) in test_edges or (v, u_node) in test_edges]
                if not pos_targets:
                    continue
                
                # Compute scores for all nodes
                scores = []
                for v in range(self.num_nodes):
                    if u == v or self.gae.G.has_edge(u_node, self.idx_to_node[v]) and (u_node, self.idx_to_node[v]) not in test_edges and (self.idx_to_node[v], u_node) not in test_edges:
                        # Exclude self and train edges
                        continue
                    # Compute cosine sim
                    val = np.dot(emb[u], emb[v]) / (np.linalg.norm(emb[u]) * np.linalg.norm(emb[v]) + 1e-10)
                    scores.append((v, val))
                
                # Rank
                scores.sort(key=lambda x: x[1], reverse=True)
                ranked_nodes = [item[0] for item in scores[:K]]
                
                # Precision@K, Recall@K
                hits_at_k = len(set(ranked_nodes) & set(pos_targets))
                precisions.append(hits_at_k / K)
                recalls.append(hits_at_k / len(pos_targets))
                hits.append(1 if hits_at_k > 0 else 0)
                
                # MRR
                mrr = 0
                for rank, v in enumerate([item[0] for item in scores]):
                    if v in pos_targets:
                        mrr = 1.0 / (rank + 1)
                        break
                mrrs.append(mrr)
                
                # MAP
                ap = 0
                hits_so_far = 0
                for rank, v in enumerate([item[0] for item in scores]):
                    if v in pos_targets:
                        hits_so_far += 1
                        ap += hits_so_far / (rank + 1)
                maps.append(ap / len(pos_targets))
                
                # NDCG
                dcg = 0
                idcg = sum([1.0 / np.log2(i + 2) for i in range(min(K, len(pos_targets)))])
                for i, v in enumerate(ranked_nodes):
                    if v in pos_targets:
                        dcg += 1.0 / np.log2(i + 2)
                ndcgs.append(dcg / idcg if idcg > 0 else 0)
                
            return {
                "precision": round(np.mean(precisions) if precisions else 0.0, 4),
                "recall": round(np.mean(recalls) if recalls else 0.0, 4),
                "ndcg": round(np.mean(ndcgs) if ndcgs else 0.0, 4),
                "mrr": round(np.mean(mrrs) if mrrs else 0.0, 4),
                "map": round(np.mean(maps) if maps else 0.0, 4),
                "hit_rate": round(np.mean(hits) if hits else 0.0, 4)
            }

        # Traditional heuristic rankers
        def compute_ranking_heuristic(method="jaccard", K=5):
            precisions = []
            recalls = []
            ndcgs = []
            mrrs = []
            maps = []
            hits = []
            for u in range(self.num_nodes):
                u_node = self.idx_to_node[u]
                pos_targets = [self.node_to_idx[v] for v in self.gae.G.neighbors(u_node) if (u_node, v) in test_edges or (v, u_node) in test_edges]
                if not pos_targets:
                    continue
                scores = []
                for v in range(self.num_nodes):
                    v_node = self.idx_to_node[v]
                    if u == v or self.gae.G.has_edge(u_node, v_node) and (u_node, v_node) not in test_edges and (v_node, u_node) not in test_edges:
                        continue
                    try:
                        if method == "jaccard":
                            score = list(nx.jaccard_coefficient(self.gae.G, [(u_node, v_node)]))[0][2]
                        else:
                            score = list(nx.adamic_adar_index(self.gae.G, [(u_node, v_node)]))[0][2]
                    except Exception:
                        score = 0.0
                    scores.append((v, score))
                scores.sort(key=lambda x: x[1], reverse=True)
                ranked_nodes = [item[0] for item in scores[:K]]
                hits_at_k = len(set(ranked_nodes) & set(pos_targets))
                precisions.append(hits_at_k / K)
                recalls.append(hits_at_k / len(pos_targets))
                hits.append(1 if hits_at_k > 0 else 0)
                mrr = 0
                for rank, v in enumerate([item[0] for item in scores]):
                    if v in pos_targets:
                        mrr = 1.0 / (rank + 1)
                        break
                mrrs.append(mrr)
                ap = 0
                hits_so_far = 0
                for rank, v in enumerate([item[0] for item in scores]):
                    if v in pos_targets:
                        hits_so_far += 1
                        ap += hits_so_far / (rank + 1)
                maps.append(ap / len(pos_targets))
                dcg = 0
                idcg = sum([1.0 / np.log2(i + 2) for i in range(min(K, len(pos_targets)))])
                for i, v in enumerate(ranked_nodes):
                    if v in pos_targets:
                        dcg += 1.0 / np.log2(i + 2)
                ndcgs.append(dcg / idcg if idcg > 0 else 0)
                
            return {
                "precision": round(np.mean(precisions) if precisions else 0.0, 4),
                "recall": round(np.mean(recalls) if recalls else 0.0, 4),
                "ndcg": round(np.mean(ndcgs) if ndcgs else 0.0, 4),
                "mrr": round(np.mean(mrrs) if mrrs else 0.0, 4),
                "map": round(np.mean(maps) if maps else 0.0, 4),
                "hit_rate": round(np.mean(hits) if hits else 0.0, 4)
            }

        # Gather all model evaluations
        jacc_auc, jacc_f1 = compute_classification_metrics(jaccard_scores, y_true)
        adam_auc, adam_f1 = compute_classification_metrics(adamic_scores, y_true)
        n2v_auc, n2v_f1 = compute_classification_metrics(n2v_scores, y_true)
        sage_auc, sage_f1 = compute_classification_metrics(sage_scores, y_true)
        light_auc, light_f1 = compute_classification_metrics(light_scores, y_true)

        jacc_rank = compute_ranking_heuristic("jaccard")
        adam_rank = compute_ranking_heuristic("adamic")
        n2v_rank = compute_ranking_metrics(n2v_emb)
        sage_rank = compute_ranking_metrics(sage_emb)
        light_rank = compute_ranking_metrics(light_emb)

        self.benchmark_results = {
            "Jaccard": {**jacc_rank, "auc": jacc_auc, "f1": jacc_f1},
            "Adamic-Adar": {**adam_rank, "auc": adam_auc, "f1": adam_f1},
            "Node2Vec": {**n2v_rank, "auc": n2v_auc, "f1": n2v_f1},
            "GraphSAGE": {**sage_rank, "auc": sage_auc, "f1": sage_f1},
            "LightGCN": {**light_rank, "auc": light_auc, "f1": light_f1}
        }

        # Save the best-performing embeddings (e.g. LightGCN or GraphSAGE based on AUC/NDCG)
        # Let's save LightGCN as the primary embedding for our similarity computations
        self.embeddings = {self.idx_to_node[idx]: light_emb[idx].tolist() for idx in range(self.num_nodes)}
        self._save_embeddings_to_db()

        self.is_trained = True
        return self.benchmark_results

    def _save_embeddings_to_db(self):
        conn = get_db_connection()
        cursor = conn.cursor()
        for node_id, vector in self.embeddings.items():
            cursor.execute("""
            INSERT OR REPLACE INTO embeddings (node_id, embedding)
            VALUES (?, ?)
            """, (node_id, json.dumps(vector)))
        conn.commit()
        conn.close()

    def get_embedding_similarity(self, node_a, node_b):
        """Computes cosine similarity between node A and node B using database embeddings."""
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT embedding FROM embeddings WHERE node_id IN (?, ?)", (node_a, node_b))
        rows = cursor.fetchall()
        conn.close()
        
        # If not trained yet, return a mock score based on Jaccard
        if len(rows) < 2:
            try:
                jacc = list(nx.jaccard_coefficient(self.gae.G, [(node_a, node_b)]))[0][2]
                # Map jaccard to a reasonable embedding-like similarity [0.4, 0.85]
                return round(0.4 + 0.45 * jacc, 4)
            except Exception:
                return 0.4

        emb_a = json.loads(rows[0]["embedding"])
        emb_b = json.loads(rows[1]["embedding"])

        a = np.array(emb_a)
        b = np.array(emb_b)
        cos_sim = np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b) + 1e-10)
        # Normalize from [-1, 1] to [0, 1] for percentage representation
        return round((cos_sim + 1.0) / 2.0, 4)

    def predict_link_probability(self, node_a, node_b):
        """Outputs relationship confidence probability and AI explanations."""
        sim = self.get_embedding_similarity(node_a, node_b)
        
        # Calculate some network stats to explain why
        neighbors_a = set(self.gae.G.neighbors(node_a)) if node_a in self.gae.G else set()
        neighbors_b = set(self.gae.G.neighbors(node_b)) if node_b in self.gae.G else set()
        mutual = list(neighbors_a & neighbors_b)
        
        same_comm = False
        if node_a in self.gae.G and node_b in self.gae.G:
            same_comm = self.gae.G.nodes[node_a].get('community_id') == self.gae.G.nodes[node_b].get('community_id')

        # Compute Jaccard
        jaccard = 0.0
        if node_a in self.gae.G and node_b in self.gae.G:
            try:
                jaccard = list(nx.jaccard_coefficient(self.gae.G, [(node_a, node_b)]))[0][2]
            except Exception:
                pass

        # Reason generator (Explainable AI)
        reasons = []
        if len(mutual) > 0:
            reasons.append(f"Shares {len(mutual)} mutual connections (including {', '.join([self.gae.G.nodes[m]['name'] for m in mutual[:2]])}).")
        else:
            reasons.append("No immediate mutual connections, suggesting a hidden/bridge relationship.")
            
        if same_comm:
            reasons.append("Members of the same structural community.")
            
        if sim > 0.75:
            reasons.append(f"Highly aligned GNN network positioning ({round(sim*100)}% embedding similarity).")
        elif sim > 0.6:
            reasons.append(f"Moderate GNN network similarity ({round(sim*100)}% embedding similarity).")
            
        if jaccard > 0.2:
            reasons.append(f"Strong overlap coefficient (Jaccard Index: {round(jaccard, 2)}).")

        return {
            "probability": round(sim, 4),
            "mutual_connections_count": len(mutual),
            "same_community": same_comm,
            "reasons": reasons
        }

if __name__ == "__main__":
    from backend.graph_analytics import GraphAnalyticsEngine
    gae = GraphAnalyticsEngine()
    engine = GNNIntelligenceEngine(gae)
    print("Training GNN models...")
    res = engine.train_models(epochs=10)
    print("Benchmark Results:")
    print(json.dumps(res, indent=2))
    print("\nLink prediction sam_altman -> pieter_levels:")
    print(engine.predict_link_probability("sam_altman", "pieter_levels"))
