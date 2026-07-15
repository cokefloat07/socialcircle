import networkx as nx
try:
    from backend.db import get_db_connection
except ModuleNotFoundError:
    from db import get_db_connection

def load_networkx_graph():
    """Loads nodes and edges from the SQLite DB and returns a NetworkX Graph."""
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Load all nodes
    cursor.execute("SELECT id, name, role, organization, community_id FROM nodes")
    nodes = cursor.fetchall()
    
    # Load all edges
    cursor.execute("SELECT source, target, weight, type FROM edges")
    edges = cursor.fetchall()
    conn.close()
    
    # Create undirected graph for community detection and path finders
    G = nx.Graph()
    
    for node in nodes:
        G.add_node(
            node["id"], 
            name=node["name"], 
            role=node["role"], 
            organization=node["organization"],
            community_id=node["community_id"]
        )
        
    for edge in edges:
        G.add_edge(
            edge["source"], 
            edge["target"], 
            weight=edge["weight"], 
            type=edge["type"]
        )
        
    return G

class GraphAnalyticsEngine:
    def __init__(self):
        self.G = load_networkx_graph()

    def reload(self):
        self.G = load_networkx_graph()

    def get_summary_metrics(self):
        """Returns overall graph metrics (Dashboard Metrics)."""
        if len(self.G) == 0:
            return {}
        
        # Calculate connected components
        components = list(nx.connected_components(self.G))
        largest_cc = self.G.subgraph(components[0]) if components else self.G
        
        try:
            diameter = nx.diameter(largest_cc)
            avg_path_length = nx.average_shortest_path_length(largest_cc)
        except Exception:
            diameter = 0
            avg_path_length = 0

        # Run Louvain to count communities
        try:
            louvain_comm = list(nx.community.louvain_communities(self.G, weight='weight'))
            num_communities = len(louvain_comm)
        except Exception:
            num_communities = 0

        return {
            "total_nodes": self.G.number_of_nodes(),
            "total_edges": self.G.number_of_edges(),
            "avg_degree": sum(dict(self.G.degree()).values()) / len(self.G),
            "density": nx.density(self.G),
            "num_communities": num_communities,
            "diameter": diameter,
            "avg_path_length": round(avg_path_length, 2)
        }

    def find_paths(self, source, target):
        """Finds shortest path, DFS, BFS, and multiple paths between source and target."""
        if source not in self.G or target not in self.G:
            return {"error": "Source or target node not found in graph."}
        
        # 1. Dijkstra Shortest Path
        try:
            dijkstra_path = nx.dijkstra_path(self.G, source, target, weight='weight')
            dijkstra_length = len(dijkstra_path) - 1
        except nx.NetworkXNoPath:
            dijkstra_path = []
            dijkstra_length = -1
            
        # 2. BFS Path
        try:
            # Reconstruct path using BFS tree
            bfs_tree = nx.bfs_tree(self.G, source)
            bfs_path = nx.shortest_path(bfs_tree, source, target)
        except Exception:
            bfs_path = []
            
        # 3. DFS Path
        try:
            dfs_tree = nx.dfs_tree(self.G, source)
            dfs_path = nx.shortest_path(dfs_tree, source, target)
        except Exception:
            dfs_path = []

        # 4. Multiple Paths (All Shortest Paths, up to 3)
        try:
            all_shortest = list(nx.all_shortest_paths(self.G, source, target, weight='weight'))[:3]
        except nx.NetworkXNoPath:
            all_shortest = []

        # Generate Explainable AI details for the path
        explanations = []
        if dijkstra_path:
            for i in range(len(dijkstra_path) - 1):
                u = dijkstra_path[i]
                v = dijkstra_path[i+1]
                edge_data = self.G.edges[u, v]
                u_name = self.G.nodes[u]['name']
                v_name = self.G.nodes[v]['name']
                edge_type = edge_data.get('type', 'connected')
                org_u = self.G.nodes[u]['organization']
                org_v = self.G.nodes[v]['organization']
                
                relation_str = f"{u_name} is a {edge_type} of {v_name}."
                if org_u == org_v and org_u != "Standalone":
                    relation_str += f" They share a professional tie at {org_u}."
                explanations.append(relation_str)

        return {
            "shortest_path": dijkstra_path,
            "degree_of_separation": dijkstra_length,
            "bfs_path": bfs_path,
            "dfs_path": dfs_path,
            "multiple_paths": all_shortest,
            "explanations": explanations
        }

    def compute_centrality(self):
        """Computes and returns degree, betweenness, closeness, eigenvector, and PageRank centralities."""
        if len(self.G) == 0:
            return []

        deg = nx.degree_centrality(self.G)
        bet = nx.betweenness_centrality(self.G, weight='weight')
        clo = nx.closeness_centrality(self.G)
        
        # Eigenvector centrality can fail to converge if the graph is disconnected or has other issues
        try:
            eig = nx.eigenvector_centrality(self.G, max_iter=1000)
        except Exception:
            eig = {node: 0.0 for node in self.G}

        pagerank = nx.pagerank(self.G, weight='weight')

        results = []
        for node in self.G.nodes():
            n_data = self.G.nodes[node]
            # Categorize the node based on centralities
            degree_val = deg[node]
            betweenness_val = bet[node]
            pagerank_val = pagerank[node]
            
            category = "Builder"
            if degree_val > 0.25:
                category = "Connector"
            if pagerank_val > 0.04:
                category = "Community Leader"
            if betweenness_val > 0.15:
                category = "Bridge User"
                
            results.append({
                "id": node,
                "name": n_data["name"],
                "role": n_data["role"],
                "organization": n_data["organization"],
                "degree": round(degree_val, 4),
                "betweenness": round(betweenness_val, 4),
                "closeness": round(clo[node], 4),
                "eigenvector": round(eig[node], 4),
                "pagerank": round(pagerank_val, 4),
                "category": category
            })
            
        return results

    def detect_communities(self, algorithm="louvain"):
        """Runs Louvain, Label Propagation, or Spectral clustering community detection."""
        if len(self.G) == 0:
            return {}

        communities = []
        if algorithm == "louvain":
            comm_sets = list(nx.community.louvain_communities(self.G, weight='weight'))
        elif algorithm == "label_propagation":
            comm_sets = list(nx.community.label_propagation_communities(self.G))
        else: # Fallback spectral or default
            # Simple greedy modularity as fallback
            comm_sets = list(nx.community.greedy_modularity_communities(self.G))

        # Assign back community IDs
        node_communities = {}
        for comm_id, comm in enumerate(comm_sets):
            for node in comm:
                node_communities[node] = comm_id + 1 # 1-indexed for frontend coloring

        # Collect leaders for each community
        community_details = {}
        pagerank = nx.pagerank(self.G)
        
        for comm_id, comm in enumerate(comm_sets):
            comm_id_1 = comm_id + 1
            comm_nodes = list(comm)
            
            # Find node with highest PageRank in this community as leader
            leader = max(comm_nodes, key=lambda n: pagerank[n])
            leader_name = self.G.nodes[leader]['name']
            
            # Form community description tags based on node organizations
            orgs = [self.G.nodes[n]['organization'] for n in comm_nodes if self.G.nodes[n]['organization'] != "Standalone"]
            primary_org = max(set(orgs), key=orgs.count) if orgs else "Independent"
            
            community_details[comm_id_1] = {
                "nodes": comm_nodes,
                "size": len(comm_nodes),
                "leader_id": leader,
                "leader_name": leader_name,
                "primary_theme": primary_org
            }

        return {
            "node_communities": node_communities,
            "community_details": community_details
        }

    def compute_heuristic_predictions(self, source):
        """Computes Jaccard, Adamic-Adar, Common Neighbors, Preferential Attachment for a source node."""
        if source not in self.G:
            return []

        neighbors = set(self.G.neighbors(source))
        non_neighbors = [node for node in self.G.nodes() if node != source and node not in neighbors]

        predictions = []
        
        for target in non_neighbors:
            # Common neighbors
            common = list(nx.common_neighbors(self.G, source, target))
            num_common = len(common)
            
            # Jaccard
            try:
                jaccard = list(nx.jaccard_coefficient(self.G, [(source, target)]))[0][2]
            except Exception:
                jaccard = 0.0
                
            # Adamic-Adar
            try:
                adamic_adar = list(nx.adamic_adar_index(self.G, [(source, target)]))[0][2]
            except Exception:
                adamic_adar = 0.0
                
            # Preferential attachment
            try:
                pref_attach = list(nx.preferential_attachment(self.G, [(source, target)]))[0][2]
            except Exception:
                pref_attach = 0.0

            # Resource allocation
            try:
                res_alloc = list(nx.resource_allocation_index(self.G, [(source, target)]))[0][2]
            except Exception:
                res_alloc = 0.0

            # Find matching community
            same_comm = self.G.nodes[source].get('community_id') == self.G.nodes[target].get('community_id')
            
            predictions.append({
                "target_id": target,
                "target_name": self.G.nodes[target]['name'],
                "target_role": self.G.nodes[target]['role'],
                "target_org": self.G.nodes[target]['organization'],
                "common_neighbors": [self.G.nodes[n]['name'] for n in common],
                "num_common": num_common,
                "jaccard": round(jaccard, 4),
                "adamic_adar": round(adamic_adar, 4),
                "preferential_attachment": pref_attach,
                "resource_allocation": round(res_alloc, 4),
                "same_community": same_comm
            })

        # Sort by Jaccard similarity descending
        predictions.sort(key=lambda x: x["jaccard"], reverse=True)
        return predictions[:6] # Return top 6 recommendations

if __name__ == "__main__":
    engine = GraphAnalyticsEngine()
    print("Summary Metrics:")
    print(engine.get_summary_metrics())
    print("\nPaths sam_altman -> pieter_levels:")
    print(engine.find_paths("sam_altman", "pieter_levels"))
