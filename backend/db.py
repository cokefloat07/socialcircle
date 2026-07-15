import sqlite3
import json
import os

DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "social_circle.db")

def get_db_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Create tables
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS nodes (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        role TEXT NOT NULL,
        organization TEXT NOT NULL,
        community_id INTEGER DEFAULT 0,
        avatar_url TEXT
    )
    """)
    
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS edges (
        source TEXT,
        target TEXT,
        weight REAL DEFAULT 1.0,
        type TEXT NOT NULL,
        PRIMARY KEY (source, target),
        FOREIGN KEY (source) REFERENCES nodes(id) ON DELETE CASCADE,
        FOREIGN KEY (target) REFERENCES nodes(id) ON DELETE CASCADE
    )
    """)
    
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS embeddings (
        node_id TEXT PRIMARY KEY,
        embedding TEXT NOT NULL, -- JSON string array of 128 floats
        FOREIGN KEY (node_id) REFERENCES nodes(id) ON DELETE CASCADE
    )
    """)
    
    conn.commit()
    
    # Check if empty, and seed data
    cursor.execute("SELECT COUNT(*) FROM nodes")
    if cursor.fetchone()[0] == 0:
        seed_data(cursor)
        conn.commit()
        
    conn.close()

def seed_data(cursor):
    # 35 Nodes: ID, Name, Role, Organization, Init_Community_ID, Avatar (generic initials or placeholders)
    nodes = [
        # AI Research Group (community_id: 1)
        ("sam_altman", "Sam Altman", "CEO", "OpenAI", 1, "https://api.dicebear.com/7.x/initials/svg?seed=SA"),
        ("ilya_sutskever", "Ilya Sutskever", "Co-Founder", "Safe Superintelligence", 1, "https://api.dicebear.com/7.x/initials/svg?seed=IS"),
        ("greg_brockman", "Greg Brockman", "President", "OpenAI", 1, "https://api.dicebear.com/7.x/initials/svg?seed=GB"),
        ("mira_murati", "Mira Murati", "Ex-CTO", "OpenAI", 1, "https://api.dicebear.com/7.x/initials/svg?seed=MM"),
        ("yann_lecun", "Yann LeCun", "Chief AI Scientist", "Meta AI", 1, "https://api.dicebear.com/7.x/initials/svg?seed=YL"),
        ("geoff_hinton", "Geoff Hinton", "AI Pioneer", "U of Toronto", 1, "https://api.dicebear.com/7.x/initials/svg?seed=GH"),
        ("andrej_karpathy", "Andrej Karpathy", "AI Educator / Founding Member", "Eureka Labs / OpenAI", 1, "https://api.dicebear.com/7.x/initials/svg?seed=AK"),
        ("dario_amodei", "Dario Amodei", "CEO", "Anthropic", 1, "https://api.dicebear.com/7.x/initials/svg?seed=DA"),
        ("daniela_amodei", "Daniela Amodei", "President", "Anthropic", 1, "https://api.dicebear.com/7.x/initials/svg?seed=DNA"),
        
        # Frontend / Next.js Group (community_id: 2)
        ("guillermo_rauch", "Guillermo Rauch", "CEO", "Vercel", 2, "https://api.dicebear.com/7.x/initials/svg?seed=GR"),
        ("lee_robinson", "Lee Robinson", "VP Product", "Vercel", 2, "https://api.dicebear.com/7.x/initials/svg?seed=LR"),
        ("sebastian_markbage", "Sebastian Markbåge", "React Core", "Vercel", 2, "https://api.dicebear.com/7.x/initials/svg?seed=SM"),
        ("dan_abramov", "Dan Abramov", "React Core Core", "Ex-Meta / Bluesky", 2, "https://api.dicebear.com/7.x/initials/svg?seed=DA"),
        ("rich_harris", "Rich Harris", "Creator of Svelte", "Vercel", 2, "https://api.dicebear.com/7.x/initials/svg?seed=RH"),
        ("tanner_linsley", "Tanner Linsley", "Creator of TanStack", "Nozzle", 2, "https://api.dicebear.com/7.x/initials/svg?seed=TL"),
        ("evan_you", "Evan You", "Creator of Vite & Vue", "Vue / Vite", 2, "https://api.dicebear.com/7.x/initials/svg?seed=EY"),
        
        # Neo4j / Graph Science Group (community_id: 3)
        ("emil_eifrem", "Emil Eifrem", "CEO & Co-founder", "Neo4j", 3, "https://api.dicebear.com/7.x/initials/svg?seed=EE"),
        ("rik_van_bruggen", "Rik Van Bruggen", "VP", "Neo4j", 3, "https://api.dicebear.com/7.x/initials/svg?seed=RV"),
        ("philip_rathle", "Philip Rathle", "VP Product", "Neo4j", 3, "https://api.dicebear.com/7.x/initials/svg?seed=PR"),
        ("albert_barabasi", "Albert-László Barabási", "Network Scientist", "Northeastern University", 3, "https://api.dicebear.com/7.x/initials/svg?seed=AB"),
        ("jure_leskovec", "Jure Leskovec", "Professor / Chief Scientist", "Stanford / Pinterest", 3, "https://api.dicebear.com/7.x/initials/svg?seed=JL"),
        ("matthias_fey", "Matthias Fey", "Creator of PyG / Co-founder", "Kumo.AI", 3, "https://api.dicebear.com/7.x/initials/svg?seed=MF"),
        
        # Tech VC / Investors (community_id: 4)
        ("marc_andreessen", "Marc Andreessen", "General Partner", "a16z", 4, "https://api.dicebear.com/7.x/initials/svg?seed=MA"),
        ("ben_horowitz", "Ben Horowitz", "General Partner", "a16z", 4, "https://api.dicebear.com/7.x/initials/svg?seed=BH"),
        ("paul_graham", "Paul Graham", "Co-founder", "Y Combinator", 4, "https://api.dicebear.com/7.x/initials/svg?seed=PG"),
        ("garry_tan", "Garry Tan", "CEO & President", "Y Combinator", 4, "https://api.dicebear.com/7.x/initials/svg?seed=GT"),
        ("naval_ravikant", "Naval Ravikant", "Co-founder", "AngelList", 4, "https://api.dicebear.com/7.x/initials/svg?seed=NR"),
        ("chris_dixon", "Chris Dixon", "General Partner (Crypto)", "a16z", 4, "https://api.dicebear.com/7.x/initials/svg?seed=CD"),
        ("peter_thiel", "Peter Thiel", "General Partner", "Founders Fund", 4, "https://api.dicebear.com/7.x/initials/svg?seed=PT"),
        
        # Indie Builders & Gaming (community_id: 5)
        ("pieter_levels", "Pieter Levels", "Indie Hacker", "NomadList / PhotoAI", 5, "https://api.dicebear.com/7.x/initials/svg?seed=PL"),
        ("danny_postma", "Danny Postma", "Founder", "HeadshotPro", 5, "https://api.dicebear.com/7.x/initials/svg?seed=DP"),
        ("marc_lou", "Marc Lou", "Indie Builder", "ShipFast", 5, "https://api.dicebear.com/7.x/initials/svg?seed=ML"),
        ("gabe_newell", "Gabe Newell", "CEO", "Valve", 5, "https://api.dicebear.com/7.x/initials/svg?seed=GN"),
        ("hideo_kojima", "Hideo Kojima", "Game Director", "Kojima Productions", 5, "https://api.dicebear.com/7.x/initials/svg?seed=HK")
    ]
    
    cursor.executemany("""
    INSERT OR REPLACE INTO nodes (id, name, role, organization, community_id, avatar_url)
    VALUES (?, ?, ?, ?, ?, ?)
    """, nodes)
    
    # Edges (source, target, weight, type)
    edges = [
        # OpenAI Internal relationships
        ("sam_altman", "greg_brockman", 1.0, "colleague"),
        ("sam_altman", "ilya_sutskever", 0.9, "colleague"),
        ("sam_altman", "mira_murati", 1.0, "colleague"),
        ("greg_brockman", "ilya_sutskever", 0.8, "colleague"),
        ("greg_brockman", "mira_murati", 0.9, "colleague"),
        ("ilya_sutskever", "mira_murati", 0.7, "colleague"),
        
        # AI Researchers Cross-Collaboration & Educators
        ("sam_altman", "andrej_karpathy", 0.9, "collaborator"),
        ("ilya_sutskever", "andrej_karpathy", 0.9, "collaborator"),
        ("greg_brockman", "andrej_karpathy", 0.8, "collaborator"),
        ("ilya_sutskever", "geoff_hinton", 1.0, "advisor"),
        ("yann_lecun", "geoff_hinton", 1.0, "collaborator"),
        ("yann_lecun", "andrej_karpathy", 0.7, "collaborator"),
        
        # Anthropic spin-off connections
        ("dario_amodei", "daniela_amodei", 1.0, "colleague"),
        ("dario_amodei", "sam_altman", 0.8, "collaborator"),
        ("daniela_amodei", "sam_altman", 0.8, "collaborator"),
        ("dario_amodei", "ilya_sutskever", 0.8, "collaborator"),
        
        # Vercel & React Core Internal
        ("guillermo_rauch", "lee_robinson", 1.0, "colleague"),
        ("guillermo_rauch", "sebastian_markbage", 0.9, "colleague"),
        ("guillermo_rauch", "rich_harris", 0.9, "colleague"),
        ("lee_robinson", "rich_harris", 0.8, "colleague"),
        ("sebastian_markbage", "dan_abramov", 1.0, "collaborator"),
        ("guillermo_rauch", "dan_abramov", 0.8, "collaborator"),
        ("rich_harris", "dan_abramov", 0.8, "collaborator"),
        
        # Vite / TanStack / Vue Frontend builders
        ("lee_robinson", "tanner_linsley", 0.8, "collaborator"),
        ("guillermo_rauch", "evan_you", 0.9, "collaborator"),
        ("rich_harris", "evan_you", 0.8, "collaborator"),
        ("tanner_linsley", "evan_you", 0.7, "collaborator"),
        ("dan_abramov", "evan_you", 0.8, "collaborator"),
        
        # Neo4j Graph community
        ("emil_eifrem", "rik_van_bruggen", 1.0, "colleague"),
        ("emil_eifrem", "philip_rathle", 1.0, "colleague"),
        ("rik_van_bruggen", "philip_rathle", 0.9, "colleague"),
        ("emil_eifrem", "albert_barabasi", 0.8, "advisor"),
        ("philip_rathle", "albert_barabasi", 0.7, "advisor"),
        ("albert_barabasi", "jure_leskovec", 0.9, "collaborator"),
        ("jure_leskovec", "matthias_fey", 1.0, "collaborator"),
        ("emil_eifrem", "jure_leskovec", 0.8, "collaborator"),
        
        # VC & YC relationships
        ("paul_graham", "garry_tan", 1.0, "colleague"),
        ("paul_graham", "sam_altman", 1.0, "advisor"),
        ("garry_tan", "sam_altman", 0.9, "friend"),
        ("paul_graham", "naval_ravikant", 0.9, "friend"),
        ("garry_tan", "naval_ravikant", 0.9, "friend"),
        ("marc_andreessen", "ben_horowitz", 1.0, "colleague"),
        ("marc_andreessen", "peter_thiel", 0.9, "friend"),
        ("ben_horowitz", "peter_thiel", 0.8, "friend"),
        ("marc_andreessen", "chris_dixon", 1.0, "colleague"),
        ("ben_horowitz", "chris_dixon", 0.9, "colleague"),
        
        # VC investments bridging groups
        ("marc_andreessen", "sam_altman", 0.8, "investor"),
        ("peter_thiel", "sam_altman", 0.9, "investor"),
        ("marc_andreessen", "guillermo_rauch", 0.9, "investor"),
        ("garry_tan", "guillermo_rauch", 0.9, "investor"),
        ("paul_graham", "guillermo_rauch", 0.8, "investor"),
        ("marc_andreessen", "emil_eifrem", 0.8, "investor"),
        ("peter_thiel", "emil_eifrem", 0.7, "investor"),
        ("chris_dixon", "naval_ravikant", 0.8, "investor"),
        
        # Indie Builders & gaming
        ("pieter_levels", "danny_postma", 0.9, "friend"),
        ("pieter_levels", "marc_lou", 0.9, "friend"),
        ("danny_postma", "marc_lou", 0.8, "friend"),
        ("gabe_newell", "hideo_kojima", 0.8, "collaborator"),
        
        # Random/bridge edges to connect the global components
        ("andrej_karpathy", "pieter_levels", 0.7, "friend"),
        ("naval_ravikant", "pieter_levels", 0.8, "investor"),
        ("guillermo_rauch", "pieter_levels", 0.7, "collaborator"),
        ("lee_robinson", "pieter_levels", 0.7, "friend"),
        ("andrej_karpathy", "yann_lecun", 0.8, "collaborator"),
        ("jure_leskovec", "ilya_sutskever", 0.8, "collaborator"),
        ("jure_leskovec", "sam_altman", 0.7, "collaborator"),
        ("matthias_fey", "ilya_sutskever", 0.7, "collaborator"),
        ("dan_abramov", "andrej_karpathy", 0.8, "friend"),
        ("sebastian_markbage", "andrej_karpathy", 0.7, "friend"),
        ("naval_ravikant", "sam_altman", 0.9, "investor"),
        ("naval_ravikant", "guillermo_rauch", 0.8, "investor"),
        ("peter_thiel", "gabe_newell", 0.7, "investor"),
        ("naval_ravikant", "gabe_newell", 0.7, "friend"),
        ("evan_you", "pieter_levels", 0.6, "friend")
    ]
    
    cursor.executemany("""
    INSERT OR REPLACE INTO edges (source, target, weight, type)
    VALUES (?, ?, ?, ?)
    """, edges)

if __name__ == "__main__":
    init_db()
    print("Database initialized successfully.")
