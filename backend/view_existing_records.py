import sqlite3
from pathlib import Path

DB_PATH = Path(__file__).resolve().parent / "truck_history.db"

conn = sqlite3.connect(f"file:{DB_PATH}?mode=ro", uri=True)
cursor = conn.cursor()

print("\n========== PREDICTION HISTORY ==========")

cursor.execute("""
    SELECT id, user_id, prediction_type,
           input_data, result, created_at
    FROM prediction_history
    ORDER BY id
""")

for row in cursor.fetchall():
    print("\nID:", row[0])
    print("User ID:", row[1])
    print("Type:", row[2])
    print("Input:", row[3])
    print("Result:", row[4])
    print("Date:", row[5])

print("\n========== CUSTOMER ENQUIRIES ==========")

cursor.execute("""
    SELECT id, user_id, customer_name,
           pickup_location, delivery_location,
           goods_type, goods_weight, created_at
    FROM transport_enquiries
    ORDER BY id
""")

for row in cursor.fetchall():
    print("\nEnquiry ID:", row[0])
    print("User ID:", row[1])
    print("Customer:", row[2])
    print("Pickup:", row[3])
    print("Delivery:", row[4])
    print("Goods:", row[5])
    print("Weight:", row[6])
    print("Date:", row[7])

print("\n========== REGISTERED TRUCKS ==========")

cursor.execute("""
    SELECT id, user_id, truck_number,
           truck_type, truck_capacity,
           current_location, available_destination
    FROM available_trucks
    ORDER BY id
""")

for row in cursor.fetchall():
    print("\nTruck ID:", row[0])
    print("User ID:", row[1])
    print("Truck Number:", row[2])
    print("Type:", row[3])
    print("Capacity:", row[4])
    print("Current Location:", row[5])
    print("Destination:", row[6])

conn.close()

print("\nRead-only inspection completed.")