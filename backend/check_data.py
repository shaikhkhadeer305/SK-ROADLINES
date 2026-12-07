import sqlite3
from pathlib import Path

DB_PATH = Path(__file__).resolve().parent / "truck_history.db"

conn = sqlite3.connect(f"file:{DB_PATH}?mode=ro", uri=True)
cursor = conn.cursor()

print("\n========== REGISTERED USERS ==========")

cursor.execute("""
    SELECT id, company_name, username
    FROM users
    ORDER BY id
""")

for row in cursor.fetchall():
    print(
        f"ID: {row[0]} | "
        f"Company: {row[1]} | "
        f"Username: {row[2]}"
    )

conn.close()