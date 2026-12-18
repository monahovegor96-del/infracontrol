import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import { MapPin } from "lucide-react";
import { request } from "./request";

type Match = {label:string; lat:number; lon:number};
type Coords = [number, number];
type Location = { latitude:number|null; longitude:number|null; address:string|null };
export function AddressMap({region, initial, readOnly = false}: {region:string; initial?:Location; readOnly?:boolean}) {
  const element = useRef<HTMLDivElement>(null);
  const [location, setLocation] = useState(initial);
  const [hint, setHint] = useState("Загружаем карту…");
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [changed, setChanged] = useState(false);
  const start = useRef(initial);
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<Match[]>([]);
  const [searching, setSearching] = useState(false);
  const [message, setMessage] = useState("");
  const searchVersion = useRef(0);
  const goTo = useRef<((point:Coords) => void) | null>(null);

  function choose(match:Match) {
    setQuery(match.label);
    goTo.current?.([match.lat, match.lon]);
  }

  async function search() {
    if (searching || failed || !goTo.current) return;
    if (query.trim().length < 3) {
      setMessage("Введите хотя бы три символа.");
      return;
    }
    const current = ++searchVersion.current;
    setSearching(true);
    setMatches([]);
    setMessage("");
    try {
      const results = await request<Match[]>("/search", {region, query:query.trim()});
      if (current !== searchVersion.current || !goTo.current) return;
      if (results.length === 1) choose(results[0]);
      else {
        setMatches(results);
        setMessage(results.length ? "Выберите адрес из списка." : "В этом регионе ничего не найдено. Уточните город и улицу.");
      }
    } catch (error) {
      if (current === searchVersion.current) setMessage((error as Error).message);
    } finally {
      if (current === searchVersion.current) setSearching(false);
    }
  }

  useEffect(() => {
    let disposed = false;
    let destroy: (() => void) | undefined;
    let version = 0;
    async function init() {
      await Promise.resolve();
      if (disposed || !element.current) return;
      const saved = start.current;
      const center: Coords | undefined = saved?.latitude != null && saved.longitude != null ?
        [saved.latitude, saved.longitude] : undefined;
      const map = L.map(element.current, {doubleClickZoom:false}).setView(center ?? [61,90], center ? 17 : 3);
      const observer = new ResizeObserver(() => map.invalidateSize());
      observer.observe(element.current);
      destroy = () => { observer.disconnect(); map.remove(); };
      map.attributionControl.setPrefix(false);
      const layer = L.tileLayer("http://127.0.0.1:8000/api/appeals/tiles/{z}/{x}/{y}.png?style=carto", {
        maxZoom:19, maxNativeZoom:18, updateWhenIdle:true,
        attribution:'<a href="https://www.geoapify.com/">Powered by Geoapify</a> · <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>'
      }).addTo(map);
      let loaded = false;
      layer.on("tileload", () => { loaded = true; });
      layer.on("load", () => {
        if (!loaded && !disposed) {
          setFailed(true);
          setHint("Карта недоступна. Проверьте подключение к Geoapify.");
        }
      });
      let pin: L.Marker | undefined;
      function mark(point:Coords) {
        if (pin) return pin.setLatLng(point);
        const icon = L.divIcon({className:"place-pin",iconSize:[26,26],iconAnchor:[13,30]});
        const marker = L.marker(point, {icon, draggable:!readOnly, title:"Место обращения"}).addTo(map);
        marker.on("dragend", () => {
          setQuery("");
          const {lat,lng} = marker.getLatLng();
          void select([lat,lng]);
        });
        pin = marker;
      }
      async function select(point:Coords) {
        searchVersion.current++;
        setSearching(false);
        setMatches([]);
        setMessage("");
        const current = ++version;
        mark(point);
        setChanged(true);
        setLocation(undefined);
        setHint("Определяем адрес…");
        const [latitude, longitude] = point;
        try {
          const result = await request<{address:string}>("/address", {region, latitude, longitude});
          if (disposed || current !== version) return;
          setLocation({latitude, longitude, address:result.address});
          setHint("Адрес определён. Чтобы изменить его, переместите метку.");
        } catch (error) {
          if (!disposed && current === version) setHint((error as Error).message);
        }
      }
      if (readOnly) {
        if (center) mark(center);
        setHint("");
        return;
      }
      goTo.current = point => {
        map.setView(point, 17, {animate:false});
        void select(point);
      };
      map.on("click", e => { setQuery(""); void select([e.latlng.lat,e.latlng.lng]); });
      setHint("Нажмите на место проблемы на карте или перетащите метку.");
      if (center) mark(center);
      else {
        try {
          const result = await request<{lat:number,lon:number,bbox?:{lat1:number,lon1:number,lat2:number,lon2:number}}>(
            "/center?region=" + encodeURIComponent(region));
          if (disposed || version) return;
          const b = result.bbox;
          if (b) map.fitBounds([[b.lat1,b.lon1],[b.lat2,b.lon2]], {maxZoom:13,animate:false});
          else map.setView([result.lat,result.lon], 10);
        } catch {
          if (!disposed && !version) setHint("Найдите нужный город на карте и выберите место.");
        }
      }
    }
    init().catch(error => {
      if (disposed) return;

      setFailed(true);
      setHint(error.message);
    });
    return () => { disposed = true; goTo.current = null; destroy?.(); };
  }, [region, attempt, readOnly]);

  return <section className="location">
    <strong>Адрес на карте</strong>
    {!readOnly && <div className="map-search" role="search">
      <input type="search" aria-label="Поиск адреса на карте" maxLength={200}
        placeholder="Город, улица, дом" value={query} onChange={e => {
          searchVersion.current++;
          setSearching(false);
          setMatches([]);
          setMessage("");
          setQuery(e.target.value);
        }} onKeyDown={e => {
          if (e.key === "Enter") { e.preventDefault(); void search(); }
        }} />
      <button type="button" className="primary-button" disabled={failed || searching}
        onClick={search}>{searching ? "Ищем…" : "Найти"}</button>
    </div>}
    {message && <small role="status">{message}</small>}
    {matches.map(match => <button className="map-choice" type="button" key={match.label}
      onClick={() => choose(match)}>{match.label}</button>)}
    <div ref={element} className="address-map" hidden={failed}/>
    <div role="status">
      {location?.address && <div className="map-result"><MapPin size={20}/>{location.address}</div>}
      <small>{hint}</small>
    </div>
    {failed && <button type="button" onClick={() => {
      setAttempt(n => n+1); setFailed(false); setHint("Загружаем карту…");
    }}>Повторить загрузку</button>}
    {location?.latitude != null && location.longitude != null ? <>
      <input type="hidden" name="latitude" value={location.latitude}/>
      <input type="hidden" name="longitude" value={location.longitude}/>
    </> : (!initial || changed) && <input type="hidden" name="missingPoint" value="1"/>}
  </section>;
}
