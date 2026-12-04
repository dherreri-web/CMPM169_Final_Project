import os, json, base64, secrets, time
from datetime import datetime, timedelta
from urllib.parse import urlencode, urlparse

import requests
from flask import Flask, jsonify, redirect, request, session, send_from_directory
from dotenv import load_dotenv

from strava_data import fetch_all_activities

load_dotenv()

app = Flask(__name__)
app.secret_key = os.environ["FLASK_SECRET_KEY"]

CLIENT_ID = os.environ["STRAVA_CLIENT_ID"]
CLIENT_SECRET = os.environ["STRAVA_CLIENT_SECRET"]
BASE_URL = os.getenv("BASE_URL", "http://localhost:5001")
PENDING = {}
PENDING_TTL = 300


@app.before_request
def force_base_host():
    if request.host != urlparse(BASE_URL).netloc:
        return redirect(BASE_URL + request.full_path.rstrip("?"))

@app.route("/")
def index():
    return send_from_directory("static", "index.html")


@app.route("/login")
def login():
    session["state"] = secrets.token_urlsafe(16)
    params = {
        "client_id": CLIENT_ID,
        "response_type": "code",
        "redirect_uri": f"{BASE_URL}/callback",
        "approval_prompt": "auto",
        "scope": "activity:read",
        "state": session["state"],
    }
    return redirect("https://www.strava.com/oauth/authorize?" + urlencode(params))


@app.route("/callback")
def callback():
    expected_state = session.pop("state", None)
    if request.args.get("error") or not expected_state or request.args.get("state") != expected_state:
        return "Authorization failed.", 400
    if "activity:read" not in request.args.get("scope", ""):
        return "Activity access is required.", 400

    r = requests.post("https://www.strava.com/oauth/token", data={
        "client_id": CLIENT_ID,
        "client_secret": CLIENT_SECRET,
        "code": request.args["code"],
        "grant_type": "authorization_code",
    })
    r.raise_for_status()
    token = r.json()["access_token"]
    activities = fetch_all_activities(token)

    now = time.time()
    for k in [k for k, (exp, _) in PENDING.items() if exp < now]:
        del PENDING[k]
    key = secrets.token_urlsafe(16)
    PENDING[key] = (now + PENDING_TTL, activities)
    return redirect(f"{BASE_URL}/#{key}")

@app.route("/data/<key>")
def data(key):
    entry = PENDING.pop(key, None)
    if not entry or entry[0] < time.time():
        return "Not found", 404
    return jsonify(entry[1])