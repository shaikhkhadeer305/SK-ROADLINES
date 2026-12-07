import sqlite3
import json
from pathlib import Path

DB_PATH = Path(__file__).resolve().parent / "truck_history.db"


# =================================
# DATABASE CONNECTION
# =================================

def get_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


# =================================
# CREATE DATABASE AND TABLES
# =================================

def create_database():
    conn = get_connection()
    cursor = conn.cursor()

    try:
        # Prediction history
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS prediction_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                prediction_type TEXT NOT NULL,
                input_data TEXT NOT NULL,
                result TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)

        cursor.execute("PRAGMA table_info(prediction_history)")
        columns = [row["name"] for row in cursor.fetchall()]
        if "user_id" not in columns:
            cursor.execute(
                "ALTER TABLE prediction_history ADD COLUMN user_id INTEGER"
            )

        # Customer enquiries
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS transport_enquiries (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                customer_name TEXT NOT NULL,
                mobile_number TEXT NOT NULL,
                pickup_location TEXT NOT NULL,
                delivery_location TEXT NOT NULL,
                goods_type TEXT NOT NULL,
                goods_weight REAL NOT NULL,
                truck_capacity REAL NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)

        cursor.execute("PRAGMA table_info(transport_enquiries)")
        columns = [row["name"] for row in cursor.fetchall()]

        enquiry_columns = {
            "user_id": "INTEGER",
            "status": "TEXT NOT NULL DEFAULT 'Pending'",
            "pickup_latitude": "REAL",
            "pickup_longitude": "REAL",
            "delivery_latitude": "REAL",
            "delivery_longitude": "REAL"
        }

        for name, column_type in enquiry_columns.items():
            if name not in columns:
                cursor.execute(
                    f"ALTER TABLE transport_enquiries ADD COLUMN {name} {column_type}"
                )

        # Available trucks
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS available_trucks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                truck_number TEXT NOT NULL UNIQUE,
                truck_type TEXT NOT NULL,
                truck_capacity REAL NOT NULL,
                current_location TEXT NOT NULL,
                available_destination TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'Available',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                latitude REAL,
                longitude REAL,
                mileage REAL NOT NULL DEFAULT 7.0
            )
        """)

        cursor.execute("PRAGMA table_info(available_trucks)")
        columns = [row["name"] for row in cursor.fetchall()]

        truck_columns = {
            "latitude": "REAL",
            "longitude": "REAL",
            "mileage": "REAL NOT NULL DEFAULT 7.0"
        }

        for name, column_type in truck_columns.items():
            if name not in columns:
                cursor.execute(
                    f"ALTER TABLE available_trucks ADD COLUMN {name} {column_type}"
                )

        # Business trips
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS business_trips (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                truck_id INTEGER NOT NULL,
                pickup_location TEXT NOT NULL,
                delivery_location TEXT NOT NULL,
                distance_km REAL NOT NULL,
                freight_revenue REAL NOT NULL,
                mileage REAL NOT NULL DEFAULT 7.0,
                diesel_price REAL NOT NULL,
                toll_estimate REAL NOT NULL DEFAULT 0,
                actual_toll REAL NOT NULL DEFAULT 0,
                trip_date DATE NOT NULL,
                status TEXT NOT NULL DEFAULT 'Completed',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)

        # Vehicle expenses
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS vehicle_expenses (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                truck_id INTEGER NOT NULL,
                expense_type TEXT NOT NULL,
                bill_date DATE NOT NULL,
                amount REAL NOT NULL,
                description TEXT,
                file_path TEXT,
                original_filename TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)

        # Indexes
        cursor.execute("""
            CREATE INDEX IF NOT EXISTS idx_trucks_status
            ON available_trucks(status)
        """)
        cursor.execute("""
            CREATE INDEX IF NOT EXISTS idx_trucks_user
            ON available_trucks(user_id)
        """)
        cursor.execute("""
            CREATE INDEX IF NOT EXISTS idx_enquiry_status
            ON transport_enquiries(status)
        """)
        cursor.execute("""
            CREATE INDEX IF NOT EXISTS idx_enquiry_user
            ON transport_enquiries(user_id)
        """)
        cursor.execute("""
            CREATE INDEX IF NOT EXISTS idx_prediction_user
            ON prediction_history(user_id)
        """)
        cursor.execute("""
            CREATE INDEX IF NOT EXISTS idx_business_trips_user
            ON business_trips(user_id)
        """)
        cursor.execute("""
            CREATE INDEX IF NOT EXISTS idx_vehicle_expenses_user
            ON vehicle_expenses(user_id)
        """)

        conn.commit()

    except Exception:
        conn.rollback()
        raise

    finally:
        conn.close()


# =================================
# PREDICTION HISTORY
# =================================

def save_prediction(user_id, prediction_type, input_data, result):
    conn = get_connection()
    try:
        conn.execute("""
            INSERT INTO prediction_history
            (user_id, prediction_type, input_data, result)
            VALUES (?, ?, ?, ?)
        """, (
            user_id, prediction_type,
            json.dumps(input_data), json.dumps(result)
        ))
        conn.commit()
    finally:
        conn.close()


def get_history(user_id):
    conn = get_connection()
    try:
        rows = conn.execute("""
            SELECT id, prediction_type, input_data, result, created_at
            FROM prediction_history
            WHERE user_id = ?
            ORDER BY id DESC
        """, (user_id,)).fetchall()
        return [dict(row) for row in rows]
    finally:
        conn.close()


def delete_prediction(user_id, prediction_id):
    conn = get_connection()
    try:
        cursor = conn.execute("""
            DELETE FROM prediction_history
            WHERE id = ? AND user_id = ?
        """, (prediction_id, user_id))
        conn.commit()
        return cursor.rowcount > 0
    finally:
        conn.close()


# =================================
# CUSTOMER ENQUIRIES
# =================================

def save_enquiry(
    user_id, customer_name, mobile_number,
    pickup_location, delivery_location, goods_type,
    goods_weight, truck_capacity,
    pickup_latitude=None, pickup_longitude=None,
    delivery_latitude=None, delivery_longitude=None
):
    conn = get_connection()
    try:
        cursor = conn.execute("""
            INSERT INTO transport_enquiries (
                user_id, customer_name, mobile_number,
                pickup_location, delivery_location,
                goods_type, goods_weight, truck_capacity,
                pickup_latitude, pickup_longitude,
                delivery_latitude, delivery_longitude
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            user_id, customer_name, mobile_number,
            pickup_location, delivery_location,
            goods_type, goods_weight, truck_capacity,
            pickup_latitude, pickup_longitude,
            delivery_latitude, delivery_longitude
        ))
        conn.commit()
        return cursor.lastrowid
    finally:
        conn.close()


def get_enquiries(user_id):
    conn = get_connection()
    try:
        rows = conn.execute("""
            SELECT id, user_id, customer_name, mobile_number,
                   pickup_location, delivery_location,
                   goods_type, goods_weight, truck_capacity,
                   created_at, status,
                   pickup_latitude, pickup_longitude,
                   delivery_latitude, delivery_longitude
            FROM transport_enquiries
            WHERE user_id = ?
            ORDER BY id DESC
        """, (user_id,)).fetchall()
        return [dict(row) for row in rows]
    finally:
        conn.close()


def update_enquiry_status(user_id, enquiry_id, status):
    if status not in ["Pending", "Approved", "Completed"]:
        return False

    conn = get_connection()
    try:
        cursor = conn.execute("""
            UPDATE transport_enquiries
            SET status = ?
            WHERE id = ? AND user_id = ?
        """, (status, enquiry_id, user_id))
        conn.commit()
        return cursor.rowcount > 0
    finally:
        conn.close()


def delete_enquiry(user_id, enquiry_id):
    conn = get_connection()
    try:
        cursor = conn.execute("""
            DELETE FROM transport_enquiries
            WHERE id = ? AND user_id = ?
        """, (enquiry_id, user_id))
        conn.commit()
        return cursor.rowcount > 0
    finally:
        conn.close()


# =================================
# TRUCK REGISTRATION
# =================================

def save_truck(
    user_id, truck_number, truck_type, truck_capacity,
    current_location, available_destination,
    latitude=None, longitude=None
):
    if (latitude is None) != (longitude is None):
        raise ValueError("Latitude and longitude must be provided together")

    if latitude is not None:
        latitude = float(latitude)
        longitude = float(longitude)

        if not -90 <= latitude <= 90:
            raise ValueError("Invalid latitude")
        if not -180 <= longitude <= 180:
            raise ValueError("Invalid longitude")

    conn = get_connection()
    try:
        cursor = conn.execute("""
            INSERT INTO available_trucks (
                user_id, truck_number, truck_type, truck_capacity,
                current_location, available_destination,
                latitude, longitude
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            user_id, truck_number.upper().strip(),
            truck_type.strip(), truck_capacity,
            current_location.strip(), available_destination.strip(),
            latitude, longitude
        ))
        conn.commit()
        return cursor.lastrowid
    except sqlite3.IntegrityError:
        return None
    finally:
        conn.close()


def get_trucks(user_id):
    conn = get_connection()
    try:
        rows = conn.execute("""
            SELECT id, user_id, truck_number, truck_type,
                   truck_capacity, current_location,
                   available_destination, status, created_at,
                   latitude, longitude, mileage
            FROM available_trucks
            WHERE user_id = ?
            ORDER BY id DESC
        """, (user_id,)).fetchall()
        return [dict(row) for row in rows]
    finally:
        conn.close()


def get_available_trucks():
    conn = get_connection()
    try:
        rows = conn.execute("""
            SELECT id, user_id, truck_number, truck_type,
                   truck_capacity, current_location,
                   available_destination, status, created_at,
                   latitude, longitude, mileage
            FROM available_trucks
            WHERE status = 'Available'
            ORDER BY id DESC
        """).fetchall()
        return [dict(row) for row in rows]
    finally:
        conn.close()


def update_truck_location(user_id, truck_id, latitude, longitude):
    latitude = float(latitude)
    longitude = float(longitude)

    if not -90 <= latitude <= 90 or not -180 <= longitude <= 180:
        return False

    conn = get_connection()
    try:
        cursor = conn.execute("""
            UPDATE available_trucks
            SET latitude = ?, longitude = ?
            WHERE id = ? AND user_id = ?
        """, (latitude, longitude, truck_id, user_id))
        conn.commit()
        return cursor.rowcount > 0
    finally:
        conn.close()


def update_truck_current_location(user_id, truck_id, current_location):
    current_location = str(current_location).strip()
    if len(current_location) < 2:
        return False

    conn = get_connection()
    try:
        cursor = conn.execute("""
            UPDATE available_trucks
            SET current_location = ?
            WHERE id = ? AND user_id = ?
        """, (current_location, truck_id, user_id))
        conn.commit()
        return cursor.rowcount > 0
    finally:
        conn.close()


def update_truck_status(user_id, truck_id, status):
    if status not in ["Available", "Booked", "Inactive"]:
        return False

    conn = get_connection()
    try:
        cursor = conn.execute("""
            UPDATE available_trucks
            SET status = ?
            WHERE id = ? AND user_id = ?
        """, (status, truck_id, user_id))
        conn.commit()
        return cursor.rowcount > 0
    finally:
        conn.close()


def delete_truck(user_id, truck_id):
    conn = get_connection()
    try:
        cursor = conn.execute("""
            DELETE FROM available_trucks
            WHERE id = ? AND user_id = ?
        """, (truck_id, user_id))
        conn.commit()
        return cursor.rowcount > 0
    finally:
        conn.close()


def update_truck_details(
    user_id, truck_id, truck_number, truck_type,
    truck_capacity, current_location, available_destination
):
    conn = get_connection()
    try:
        cursor = conn.execute("""
            UPDATE available_trucks
            SET truck_number = ?, truck_type = ?,
                truck_capacity = ?, current_location = ?,
                available_destination = ?
            WHERE id = ? AND user_id = ?
        """, (
            truck_number.upper().strip(), truck_type.strip(),
            float(truck_capacity), current_location.strip(),
            available_destination.strip(), truck_id, user_id
        ))
        conn.commit()
        return cursor.rowcount > 0
    except sqlite3.IntegrityError:
        return False
    finally:
        conn.close()


# =================================
# TRUCK MILEAGE
# =================================

def update_truck_mileage(user_id, truck_id, mileage):
    mileage = float(mileage)
    if mileage <= 0 or mileage > 50:
        return False

    conn = get_connection()
    try:
        cursor = conn.execute("""
            UPDATE available_trucks
            SET mileage = ?
            WHERE id = ? AND user_id = ?
        """, (mileage, truck_id, user_id))
        conn.commit()
        return cursor.rowcount > 0
    finally:
        conn.close()


# =================================
# BUSINESS TRIPS
# =================================

def save_business_trip(
    user_id, truck_id, pickup_location, delivery_location,
    distance_km, freight_revenue, mileage, diesel_price,
    toll_estimate, actual_toll, trip_date
):
    conn = get_connection()
    try:
        cursor = conn.execute("""
            INSERT INTO business_trips (
                user_id, truck_id, pickup_location, delivery_location,
                distance_km, freight_revenue, mileage, diesel_price,
                toll_estimate, actual_toll, trip_date
            )
            SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
            WHERE EXISTS (
                SELECT 1 FROM available_trucks
                WHERE id = ? AND user_id = ?
            )
        """, (
            user_id, truck_id, pickup_location, delivery_location,
            distance_km, freight_revenue, mileage, diesel_price,
            toll_estimate, actual_toll, trip_date,
            truck_id, user_id
        ))

        if cursor.rowcount == 0:
            conn.rollback()
            return None

        trip_id = cursor.lastrowid
        conn.commit()
        return trip_id
    finally:
        conn.close()


def get_business_trips(user_id):
    conn = get_connection()
    try:
        rows = conn.execute("""
            SELECT business_trips.*, available_trucks.truck_number
            FROM business_trips
            JOIN available_trucks
              ON business_trips.truck_id = available_trucks.id
            WHERE business_trips.user_id = ?
            ORDER BY business_trips.id DESC
        """, (user_id,)).fetchall()
        return [dict(row) for row in rows]
    finally:
        conn.close()


# =================================
# VEHICLE EXPENSES
# =================================

def save_vehicle_expense(
    user_id, truck_id, expense_type, bill_date,
    amount, description=None, file_path=None,
    original_filename=None
):
    conn = get_connection()
    try:
        cursor = conn.execute("""
            INSERT INTO vehicle_expenses (
                user_id, truck_id, expense_type, bill_date,
                amount, description, file_path, original_filename
            )
            SELECT ?, ?, ?, ?, ?, ?, ?, ?
            WHERE EXISTS (
                SELECT 1 FROM available_trucks
                WHERE id = ? AND user_id = ?
            )
        """, (
            user_id, truck_id, expense_type, bill_date,
            amount, description, file_path, original_filename,
            truck_id, user_id
        ))

        if cursor.rowcount == 0:
            conn.rollback()
            return None

        expense_id = cursor.lastrowid
        conn.commit()
        return expense_id
    finally:
        conn.close()


def get_vehicle_expenses(user_id):
    conn = get_connection()
    try:
        rows = conn.execute("""
            SELECT vehicle_expenses.*, available_trucks.truck_number
            FROM vehicle_expenses
            JOIN available_trucks
              ON vehicle_expenses.truck_id = available_trucks.id
            WHERE vehicle_expenses.user_id = ?
            ORDER BY vehicle_expenses.id DESC
        """, (user_id,)).fetchall()
        return [dict(row) for row in rows]
    finally:
        conn.close()


def delete_vehicle_expense(user_id, expense_id):
    conn = get_connection()
    try:
        cursor = conn.execute("""
            DELETE FROM vehicle_expenses
            WHERE id = ? AND user_id = ?
        """, (expense_id, user_id))
        conn.commit()
        return cursor.rowcount > 0
    finally:
        conn.close()


# =================================
# CREATE DATABASE ON STARTUP
# =================================

create_database()