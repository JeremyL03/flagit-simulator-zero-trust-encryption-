"""
FlagIT FastAPI Server — Phase 8 Master Edition
==============================================
Merged logic: High-Alert Overrides + Robust Extension Support.
"""

import re
import sys
import os
from contextlib import asynccontextmanager
from typing import Literal, Optional

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

import base64
from cryptography.hazmat.primitives import serialization, hashes
from cryptography.hazmat.primitives.asymmetric import padding
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

import json
from datetime import datetime, timezone
from motor.motor_asyncio import AsyncIOMotorClient

# ── Path setup ────────────────────────────────────────────────────────────────
# Prioritizes your local development path
ROOT = os.path.join(os.path.expanduser("~"), "flagit-simulator")
if ROOT not in sys.path:
    sys.path.append(ROOT)

from .training.ensemble_fusion import FlagItEnsemble

# ─────────────────────────────────────────────────────────────────────────────
#  MODEL LIFESPAN
# ─────────────────────────────────────────────────────────────────────────────
ml_engine: dict = {}

@asynccontextmanager
async def lifespan(app: FastAPI):
    print("=" * 60)
    print("  🛡️  FlagIT API — Loading Phase 8 Ensemble...")
    ml_engine["ensemble"] = FlagItEnsemble()
    print("✅ All models loaded and ready.\n")
    yield
    ml_engine.clear()
    print("🔴 Server shut down.")

# ─────────────────────────────────────────────────────────────────────────────
#  APP INIT
# ─────────────────────────────────────────────────────────────────────────────
app = FastAPI(title="FlagIT AI Threat Detection API", version="8.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─────────────────────────────────────────────────────────────────────────────
#  HELPERS
# ─────────────────────────────────────────────────────────────────────────────

def _get_ensemble() -> FlagItEnsemble:
    ensemble = ml_engine.get("ensemble")
    if not ensemble:
        raise HTTPException(status_code=503, detail="Models initialising.")
    return ensemble

def apply_hard_overrides(result, raw_text):
    """Restores your Phase 7 high-alert logic for MFA and Lookalike domains."""
    reasons_list = result.get("reasons", [])
    body_lower = raw_text.lower()
    
    # 1. Hyphenated / Lookalike Hard Override
    target_phrase = "Suspicious hyphenated or lookalike domain"
    if any(target_phrase in str(r) for r in reasons_list):
        result["score"] = max(result["score"], 0.85)
        result["is_phishing"] = True
        result["confidence"] = "High (Hard Override)"

    # 2. MFA Social Engineering High-Alert
    mfa_triggers = [
        ('verification code', 'reply'),
        ('6-digit', 'text me'),
        ('mfa', 'send')
    ]
    
    for term1, term2 in mfa_triggers:
        if term1 in body_lower and term2 in body_lower:
            result["score"] = 0.95
            result["is_phishing"] = True
            result["confidence"] = "Critical"
            if "reasons" not in result: result["reasons"] = []
            result["reasons"].append("Critical Alert: Unauthorized request for MFA tokens detected.")
            break
            
    return result

# ─────────────────────────────────────────────────────────────────────────────
#  ENDPOINTS
# ─────────────────────────────────────────────────────────────────────────────

@app.get("/health")
async def health_check():
    return {"status": "online", "models_loaded": "ensemble" in ml_engine}

@app.post("/predict/email")
async def predict_email(request: Request):
    ensemble = _get_ensemble()
    try:
        data = await request.json()
        content = data.get("raw_content") or data.get("text") or ""
        
        result = ensemble.predict_flagit(
            url=data.get("url", "TEXT_ONLY"), 
            body=content, 
            sender=data.get("sender", ""),
            platform="email",
            subject=data.get("subject", "[Email Scan]")
        )
        
        result = apply_hard_overrides(result, content)
        result["platform"] = "email"
        return result
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc))

@app.post("/predict/chat")
async def predict_chat(request: Request):
    ensemble = _get_ensemble()
    try:
        data = await request.json()
        platform = data.get("platform", "telegram")
        text = data.get("text", "")
        
        result = ensemble.predict_flagit(
            url=data.get("url", "TEXT_ONLY"),
            body=text,
            sender=data.get("sender", ""),
            platform=platform,
            subject=f"[{platform.upper()} MESSAGE]"
        )
        
        result = apply_hard_overrides(result, text)
        result["platform"] = platform
        return result
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc))

@app.post("/predict/universal")
async def predict_universal(request: Request):
    """Auto-detects format and applies specialized overrides."""
    ensemble = _get_ensemble()
    try:
        raw_bytes = await request.body()
        raw_text = raw_bytes.decode("utf-8", errors="replace").strip()
        
        # Detection logic from your original Phase 7
        is_email = bool(re.search(r'^(Subject:|From:|To:|Date:)', raw_text, re.I | re.M)) or len(raw_text) > 300
        
        # Extract sender/url if possible
        found_urls = re.findall(r"https?://[^\s<>\"']+", raw_text)
        url = found_urls[0] if found_urls else "TEXT_ONLY"
        
        result = ensemble.predict_flagit(
            url=url,
            body=raw_text,
            platform="email" if is_email else "sms",
            subject="[Universal Scan]"
        )
        
        result = apply_hard_overrides(result, raw_text)
        result["platform"] = "email" if is_email else "sms"
        return result
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("src.main:app", host="0.0.0.0", port=8000, reload=True)


# ─────────────────────────────────────────────────────────────────────────────
#  PHASE 4: ZERO-TRUST DECRYPTION ENDPOINT
# ─────────────────────────────────────────────────────────────────────────────

# Load the private key into memory when the server starts
try:
    # Changed from os.path.join(ROOT, ...) to just look in the current active folder
    with open("server_private.pem", "rb") as key_file:
        SERVER_PRIVATE_KEY = serialization.load_pem_private_key(
            key_file.read(),
            password=None,
        )
    print("✅ Server Private Key loaded for Zero-Trust Decryption.")
except FileNotFoundError:
    print("⚠️ Warning: server_private.pem not found. Decryption endpoint will fail.")
    SERVER_PRIVATE_KEY = None

@app.post("/ingest/simulator")
async def ingest_simulator_data(request: Request):
    if not SERVER_PRIVATE_KEY:
        raise HTTPException(status_code=500, detail="Server cryptography not initialized.")
        
    try:
        payload = await request.json()
        
        # 1. Decode the Base64 payload from the Chrome Extension
        encrypted_data = base64.b64decode(payload['encryptedData'])
        iv = base64.b64decode(payload['initializationVector'])
        wrapped_key = base64.b64decode(payload['wrappedSessionKey'])
        
        # 2. Unwrap the AES Session Key using our RSA Private Key
        aes_key = SERVER_PRIVATE_KEY.decrypt(
            wrapped_key,
            padding.OAEP(
                mgf=padding.MGF1(algorithm=hashes.SHA256()),
                algorithm=hashes.SHA256(),
                label=None
            )
        )
        
        # 3. Decrypt the actual payload using the unwrapped AES Key
        aesgcm = AESGCM(aes_key)
        decrypted_bytes = aesgcm.decrypt(iv, encrypted_data, None)
        sanitized_text = decrypted_bytes.decode('utf-8')
        
        print("\n" + "="*50)
        print("🔓 SECURE PAYLOAD DECRYPTED SUCCESSFULLY!")
        
        # 4. Format the payload for the Database
        try:
            # Try to parse it as JSON if your frontend sent it as a JSON string
            document = json.loads(sanitized_text)
        except json.JSONDecodeError:
            # Otherwise, just save it as a raw text string
            document = {"sanitized_content": sanitized_text}
            
        # Add a precise timestamp of when the threat was captured
        document["ingested_at"] = datetime.now(timezone.utc).isoformat()
        
        # 5. Push to MongoDB Cloud!
        await intel_collection.insert_one(document)
        print("☁️ Successfully saved threat data to MongoDB!")
        print("="*50 + "\n")
        
        return {"status": "success", "message": "Payload decrypted and saved to cloud."}
        
    except Exception as exc:
        print(f"❌ Decryption/Database Failed: {str(exc)}")
        raise HTTPException(status_code=400, detail="Cryptographic unlock or DB insertion failed.")


# ─────────────────────────────────────────────────────────────────────────────
#  PHASE 5: DATABASE SETUP (MONGODB CLOUD)
# ─────────────────────────────────────────────────────────────────────────────
MONGO_URI = "mongodb+srv://flagitAdmin:admin123@flagit-cluster.0va0rbm.mongodb.net/?appName=flagit-cluster"

try:
    db_client = AsyncIOMotorClient(MONGO_URI)
    db = db_client["flagit_db"]      # The name of your database
    intel_collection = db["emailLogs"]   # The name of your collection (table)
    print("✅ Successfully connected to MongoDB Cloud.")
except Exception as e:
    print(f"⚠️ Warning: Failed to connect to MongoDB: {e}")        