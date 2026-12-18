import json
import re
from functools import lru_cache
from urllib.parse import urlencode
from urllib.request import urlopen

from fastapi import HTTPException, Response
from app.database import settings


def fetch(path, **params):
    if not settings.geoapify_api_key:
        raise HTTPException(503, "Добавьте GEOAPIFY_API_KEY в backend/.env")
    params["apiKey"] = settings.geoapify_api_key
    try:
        with urlopen("https://maps.geoapify.com/" + path + "?" + urlencode(params)
                     if path.startswith("v1/tile/") else
                     "https://api.geoapify.com/" + path + "?" + urlencode(params), timeout=15) as res:
            return res.read()
    except OSError:
        raise HTTPException(503, "Geoapify недоступен. Проверьте подключение и лимит запросов.") from None


@lru_cache(maxsize=256)
def tile(z, x, y):
    if not 0 <= z <= 19 or not (0 <= x < 2**z and 0 <= y < 2**z):
        raise HTTPException(404)
    return fetch(f"v1/tile/osm-bright/{z}/{x}/{y}.png", lang="ru")


def map_tile(z: int, x: int, y: int):
    return Response(tile(z, x, y), media_type="image/png", headers={"Cache-Control": "private, max-age=86400"})


def geocode(mode, **params):
    data = json.loads(fetch("v1/geocode/" + mode, lang="ru", format="json", limit=1, **params))
    if not data.get("results"):
        raise HTTPException(422, "Адрес не найден. Переместите метку.")
    return data["results"][0]


@lru_cache(maxsize=128)
def center(region):
    place = geocode("search", text=region + ", Россия")
    return {"lat": place["lat"], "lon": place["lon"], "bbox": place.get("bbox")}


def region_key(name):
    name = re.split(r"\s+[—–-]\s+|\(", name.lower())[0]
    return re.sub(r"[^а-я0-9]", "", name.replace("ё", "е").replace("республика", ""))


@lru_cache(maxsize=512)
def resolve(region: str, latitude: float, longitude: float):
    a = geocode("reverse", lat=latitude, lon=longitude)
    city = a.get("city") or a.get("town") or a.get("village")
    if not in_region(a, region):
        raise HTTPException(422, "Метка вне выбранного региона или регион не распознан.")
    street = a.get("street") or a.get("name")
    if not street or (a.get("distance") or 0) > 150:
        raise HTTPException(422, "Переместите метку ближе к улице или зданию.")
    parts = [city or a.get("county") or region, street]
    if a.get("housenumber") and (a.get("distance") or 0) <= 35:
        parts.append(a["housenumber"])
    return ", ".join(dict.fromkeys(parts))[:255]


@lru_cache(maxsize=256)
def search_addresses(region, query):
    text = query if region.casefold() in query.casefold() else f"{query}, {region}"
    data = json.loads(fetch("v1/geocode/search", text=text, lang="ru", format="json", limit=6))
    matches = {}
    for place in data.get("results", []):
        if not in_region(place, region) or not (place.get("street") or place.get("name")):
            continue
        if place.get("result_type") in {"country", "state", "city", "county", "postcode"}:
            continue
        label = place["formatted"]
        if place.get("street") and place.get("housenumber"):
            label = ", ".join(dict.fromkeys(v for v in (
                place.get("county"), place.get("city"), place.get("village"),
                place["street"], place["housenumber"]) if v))
        matches.setdefault(label, {"label": label, "lat": place["lat"], "lon": place["lon"]})
    return list(matches.values())


def in_region(place, region):
    return any(region_key(place[k]) == region_key(region)
               for k in ("state", "city", "town", "village", "county") if place.get(k))
