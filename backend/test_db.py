import os

from dotenv import load_dotenv
from sqlalchemy import create_engine, text

load_dotenv("../.env")

database_url = os.getenv("DATABASE_URL")
if not database_url:
    raise RuntimeError("DATABASE_URL manquante")

engine = create_engine(database_url, pool_pre_ping=True)

with engine.connect() as conn:
    result = conn.execute(text("SELECT 1"))
    print(result.scalar())