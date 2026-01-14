import firebase_admin
from firebase_admin import credentials, auth, firestore

from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent.parent
SERVICE_ACCOUNT = BASE_DIR / "serviceAccountKey.json"

cred = credentials.Certificate(SERVICE_ACCOUNT)

firebase_admin.initialize_app(cred)

db = firestore.client()
