import requests

METERS_PER_MILE = 1609.34
FEET_PER_METER = 3.28084

def get_data(a):
    miles = a["distance"] / METERS_PER_MILE
    running_time = a["moving_time"]
    return {
        "date": a["start_date_local"].rstrip("Z"),
        "sport_type": a.get("sport_type", a["type"]),
        "distance": round(miles, 2),
        "running_time": running_time,
        "pace": round(running_time / miles) if miles > 0 else None,
        "elevation": round(a["total_elevation_gain"] * FEET_PER_METER),
    }

def fetch_all_activities(token):
    headers = {"Authorization" : f"Bearer {token}"}
    activities, page = [], 1
    while True:
        r = requests.get(
            "https://www.strava.com/api/v3/athlete/activities", 
            headers = headers, 
            params = {"per_page": 200, "page": page},
        )
        r.raise_for_status()
        batch = r.json()
        if not batch:
            break
        activities.extend(get_data(activity) for activity in batch)
        page += 1
    activities.sort(key = lambda a: a["date"])
    return activities


