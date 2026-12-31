import os
from dotenv import load_dotenv

load_dotenv()


class Config:
    """Application configuration loaded from environment variables."""

    SECRET_KEY = os.getenv("SECRET_KEY", "atelier-kaya-dev-key-change-me")
    DEBUG = os.getenv("FLASK_DEBUG", "true").lower() in ("1", "true", "yes")
    PORT = int(os.getenv("PORT", "5000"))

    # Database engine: 'mysql' (default) or 'sqlite'
    DB_ENGINE = os.getenv("DB_ENGINE", "mysql").strip().lower()

    MYSQL_HOST = os.getenv("MYSQL_HOST", "127.0.0.1")
    MYSQL_PORT = int(os.getenv("MYSQL_PORT", "3306"))
    MYSQL_USER = os.getenv("MYSQL_USER", "root")
    MYSQL_PASSWORD = os.getenv("MYSQL_PASSWORD", "")
    MYSQL_DATABASE = os.getenv("MYSQL_DATABASE", "atelier_kaya")

    BASE_DIR = os.path.dirname(os.path.abspath(__file__))
    SQLITE_PATH = os.getenv(
        "SQLITE_PATH",
        os.path.join(BASE_DIR, "database", "atelier_kaya.db"),
    )

    ALLOWED_SERVICES = (
        "Full Home Interiors",
        "Kitchen & Wardrobes",
        "Living & Dining Design",
        "Office & Studio Design",
        "Space Consultation",
    )

    ALLOWED_STATUSES = ("New", "Contacted", "Closed")
