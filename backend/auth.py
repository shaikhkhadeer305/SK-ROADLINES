import sqlite3
import hashlib
import secrets
from pathlib import Path

DB_PATH = Path(__file__).resolve().parent / "truck_history.db"


# =================================
# DATABASE CONNECTION
# =================================

def get_auth_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


# =================================
# CREATE AUTH TABLES
# =================================

def create_auth_table():
    conn = get_auth_connection()
    cursor = conn.cursor()

    try:
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                company_name TEXT NOT NULL DEFAULT '',
                username TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)

        # Migration for existing users table
        cursor.execute("PRAGMA table_info(users)")
        columns = [row["name"] for row in cursor.fetchall()]

        if "company_name" not in columns:
            cursor.execute("""
                ALTER TABLE users
                ADD COLUMN company_name TEXT NOT NULL DEFAULT ''
            """)

        cursor.execute("""
            CREATE TABLE IF NOT EXISTS user_sessions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                token TEXT UNIQUE NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id)
            )
        """)

        cursor.execute("""
            CREATE INDEX IF NOT EXISTS idx_sessions_token
            ON user_sessions(token)
        """)

        conn.commit()

    except Exception:
        conn.rollback()
        raise

    finally:
        conn.close()


# =================================
# PASSWORD HASHING
# =================================

def hash_password(password):
    salt = secrets.token_hex(16)

    password_hash = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt.encode("utf-8"),
        100000
    ).hex()

    return salt + ":" + password_hash


# =================================
# VERIFY PASSWORD
# =================================

def verify_password(password, stored_password):
    try:
        salt, saved_hash = stored_password.split(":")

        new_hash = hashlib.pbkdf2_hmac(
            "sha256",
            password.encode("utf-8"),
            salt.encode("utf-8"),
            100000
        ).hex()

        return secrets.compare_digest(new_hash, saved_hash)

    except (ValueError, AttributeError):
        return False


# =================================
# REGISTER USER
# =================================

def register_user(username, password, company_name=""):

    username = username.strip()
    company_name = company_name.strip()

    if not username or not password or not company_name:
        return False

    if len(username) < 3 or len(password) < 8:
        return False

    if len(company_name) < 2:
        return False

    conn = get_auth_connection()
    cursor = conn.cursor()

    try:
        password_hash = hash_password(password)

        cursor.execute(
            """
            INSERT INTO users (
                company_name,
                username,
                password_hash
            )
            VALUES (?, ?, ?)
            """,
            (company_name, username, password_hash)
        )

        conn.commit()
        return True

    except sqlite3.IntegrityError:
        return False

    finally:
        conn.close()


# =================================
# LOGIN USER
# =================================

def login_user(username, password):

    conn = get_auth_connection()
    cursor = conn.cursor()

    cursor.execute(
        """
        SELECT id, company_name, username, password_hash
        FROM users
        WHERE username = ?
        """,
        (username.strip(),)
    )

    user = cursor.fetchone()

    if user is None:
        conn.close()
        return None

    if not verify_password(password, user["password_hash"]):
        conn.close()
        return None

    token = secrets.token_urlsafe(32)

    try:
        cursor.execute(
            """
            INSERT INTO user_sessions (user_id, token)
            VALUES (?, ?)
            """,
            (user["id"], token)
        )

        conn.commit()

        return {
            "message": "Login successful",
            "user_id": user["id"],
            "company_name": user["company_name"],
            "username": user["username"],
            "token": token
        }

    finally:
        conn.close()


# =================================
# RESET PASSWORD
# =================================

def reset_password(username, new_password):

    if not username or not new_password:
        return False

    if len(new_password) < 8:
        return False

    conn = get_auth_connection()
    cursor = conn.cursor()

    try:
        cursor.execute(
            "SELECT id FROM users WHERE username = ?",
            (username.strip(),)
        )

        user = cursor.fetchone()

        if user is None:
            return False

        new_password_hash = hash_password(new_password)

        cursor.execute(
            """
            UPDATE users
            SET password_hash = ?
            WHERE id = ?
            """,
            (new_password_hash, user["id"])
        )

        # Invalidate existing login sessions
        cursor.execute(
            "DELETE FROM user_sessions WHERE user_id = ?",
            (user["id"],)
        )

        conn.commit()
        return True

    except Exception:
        conn.rollback()
        raise

    finally:
        conn.close()


# =================================
# VERIFY LOGIN TOKEN
# =================================

def verify_token(token):

    if not token:
        return None

    conn = get_auth_connection()
    cursor = conn.cursor()

    try:
        cursor.execute(
            """
            SELECT
                users.id,
                users.username,
                users.company_name
            FROM user_sessions
            JOIN users
                ON users.id = user_sessions.user_id
            WHERE user_sessions.token = ?
            """,
            (token,)
        )

        user = cursor.fetchone()

        if user is None:
            return None

        return {
            "user_id": user["id"],
            "username": user["username"],
            "company_name": user["company_name"]
        }

    finally:
        conn.close()


# =================================
# LOGOUT USER
# =================================

def logout_user(token):

    if not token:
        return False

    conn = get_auth_connection()
    cursor = conn.cursor()

    try:
        cursor.execute(
            "DELETE FROM user_sessions WHERE token = ?",
            (token,)
        )

        conn.commit()

        return cursor.rowcount > 0

    finally:
        conn.close()


# =================================
# CREATE DATABASE TABLES
# =================================

create_auth_table()