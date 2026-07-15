import sys
import os
import unittest
import json
import sqlite3

# Ensure backend directory is in python path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from fastapi.testclient import TestClient
try:
    from backend.db import init_db, get_db_connection, DB_PATH
    from backend.graph_analytics import GraphAnalyticsEngine
    from backend.gnn_engine import GNNIntelligenceEngine
    from backend.main import app
except ModuleNotFoundError:
    from db import init_db, get_db_connection, DB_PATH
    from graph_analytics import GraphAnalyticsEngine
    from gnn_engine import GNNIntelligenceEngine
    from main import app

class TestSocialCircleAI(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # Initialize DB and seed
        init_db()
        cls.client_context = TestClient(app)
        cls.client = cls.client_context.__enter__()

    @classmethod
    def tearDownClass(cls):
        cls.client_context.__exit__(None, None, None)

    def test_database_connection(self):
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT COUNT(*) FROM nodes")
        nodes_count = cursor.fetchone()[0]
        cursor.execute("SELECT COUNT(*) FROM edges")
        edges_count = cursor.fetchone()[0]
        conn.close()
        
        self.assertGreater(nodes_count, 30, "Database should have seeded 35 nodes.")
        self.assertGreater(edges_count, 70, "Database should have seeded edges.")

    def test_graph_analytics(self):
        engine = GraphAnalyticsEngine()
        
        # Test summary metrics
        metrics = engine.get_summary_metrics()
        self.assertEqual(metrics["total_nodes"], 34) # 34 nodes seeded actually
        self.assertGreater(metrics["total_edges"], 50)
        self.assertGreater(metrics["avg_degree"], 2.0)
        
        # Test Dijkstra path
        path_data = engine.find_paths("sam_altman", "pieter_levels")
        self.assertIn("shortest_path", path_data)
        self.assertGreaterEqual(path_data["degree_of_separation"], 1)
        self.assertGreater(len(path_data["explanations"]), 0)
        
        # Test centralities
        centralities = engine.compute_centrality()
        self.assertEqual(len(centralities), len(engine.G))
        # Sam Altman or Paul Graham should have high centralities
        sam_cent = next(c for c in centralities if c["id"] == "sam_altman")
        self.assertGreater(sam_cent["pagerank"], 0.0)

    def test_gnn_engine_toy_train(self):
        engine = GraphAnalyticsEngine()
        gnn = GNNIntelligenceEngine(engine)
        
        # Train for a tiny epoch count to verify GNN training works without crash
        benchmark = gnn.train_models(epochs=2)
        
        self.assertTrue(gnn.is_trained)
        self.assertIn("LightGCN", benchmark)
        self.assertIn("GraphSAGE", benchmark)
        self.assertIn("auc", benchmark["LightGCN"])
        
        # Verify cosine similarity is computed properly and normalized
        sim = gnn.get_embedding_similarity("sam_altman", "pieter_levels")
        self.assertTrue(0.0 <= sim <= 1.0)
        
        # Verify link prediction format
        pred = gnn.predict_link_probability("sam_altman", "pieter_levels")
        self.assertIn("probability", pred)
        self.assertIn("reasons", pred)
        self.assertGreater(len(pred["reasons"]), 0)

    def test_fastapi_endpoints(self):
        # 1. Test GET /api/graph
        response = self.client.get("/api/graph")
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertIn("nodes", data)
        self.assertIn("edges", data)
        self.assertIn("metrics", data)
        self.assertGreater(len(data["nodes"]), 30)

        # 2. Test GET /api/path
        response = self.client.get("/api/path?source=sam_altman&target=pieter_levels")
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertIn("shortest_path", data)
        self.assertIn("explanations", data)

        # 3. Test GET /api/recommendations
        response = self.client.get("/api/recommendations?node_id=sam_altman")
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertGreater(len(data), 0)
        self.assertIn("probability", data[0])
        self.assertIn("reasons", data[0])

        # 4. Test GET /api/influence
        response = self.client.get("/api/influence")
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertGreater(len(data), 0)
        self.assertEqual(data[0]["id"], "sam_altman") # Ranked highest in pagerank generally

        # 5. Test CRUD - Add Node & Edge
        new_node = {
            "id": "unittest_user",
            "name": "Unit Tester",
            "role": "QA Engineer",
            "organization": "FastAPI Inc",
            "community_id": 1,
            "avatar_url": ""
        }
        response = self.client.post("/api/node", json=new_node)
        self.assertEqual(response.status_code, 200)
        
        new_edge = {
            "source": "sam_altman",
            "target": "unittest_user",
            "weight": 1.0,
            "type": "colleague"
        }
        response = self.client.post("/api/edge", json=new_edge)
        self.assertEqual(response.status_code, 200)
        
        # Verify added correctly
        response = self.client.get("/api/graph")
        nodes_list = [n["id"] for n in response.json()["nodes"]]
        self.assertIn("unittest_user", nodes_list)
        
        # Delete Node (and automatic edge clean)
        response = self.client.delete("/api/node/unittest_user")
        self.assertEqual(response.status_code, 200)
        
        response = self.client.get("/api/graph")
        nodes_list = [n["id"] for n in response.json()["nodes"]]
        self.assertNotIn("unittest_user", nodes_list)

if __name__ == "__main__":
    unittest.main()
