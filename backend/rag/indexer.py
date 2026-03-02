import chromadb
from chromadb.config import Settings
import os

DB_DIR = os.path.join(os.path.dirname(__file__), "chroma_db")

def get_chroma_client():
    return chromadb.PersistentClient(path=DB_DIR)

def get_collection():
    client = get_chroma_client()
    return client.get_or_create_collection(name="job_market")

def index_jds(documents: list[str], metadatas: list[dict], ids: list[str]):
    collection = get_collection()
    collection.add(
        documents=documents,
        metadatas=metadatas,
        ids=ids
    )
    print(f"Indexed {len(documents)} JDs into ChromaDB.")
