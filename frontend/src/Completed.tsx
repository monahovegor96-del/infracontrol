import { useEffect, useRef, useState } from "react";
import { CreatedDate, ReplyDate } from "./ReplyDate";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { ArrowLeft, ChevronRight, MapPin } from "lucide-react";

const api = "http://127.0.0.1:8000/api/appeals";
type Report = {
  id:number; title:string; category:string; description:string; region:string|null;
  address:string|null; latitude:number|null; longitude:number|null; created_at:string|null;
  reply:string|null; department_reply:string; department_replied_at:string|null; before:boolean; after:boolean;
};
function point(row:Report): L.LatLngTuple | undefined {
  if (row.latitude != null && row.longitude != null) return [row.latitude,row.longitude];
}

export default function Completed() {
  const [rows,setRows] = useState<Report[]>([]);
  const [status,setStatus] = useState("Загружаем отчёты…");
  const [selected,select] = useState<number>();
  const [region,setRegion] = useState("");
  const container = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const shown = rows.filter(r => !region || r.region === region);
  const current = shown.find(r => r.id === selected);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(api + "/completed", {signal:controller.signal});
        if (!response.ok) throw Error();
        const data:Report[] = await response.json();
        setRows(data);
        setStatus(data.length ? "" : "Пока нет выполненных обращений с отчётом.");
      } catch {
        if (!controller.signal.aborted) setStatus("Не удалось загрузить отчёты. Обновите страницу.");
      }
    }
    void load();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const map = L.map(container.current!, {scrollWheelZoom:false}).setView([56,52],4);
    mapRef.current = map;
    map.attributionControl.setPrefix(false);
    L.tileLayer(api + "/tiles/{z}/{x}/{y}.png?style=carto", {
      maxZoom:19, maxNativeZoom:18, updateWhenIdle:true,
      attribution:'<a href="https://www.geoapify.com/">Powered by Geoapify</a> · <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>'
    }).addTo(map);
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(container.current!);
    return () => { observer.disconnect(); map.remove(); mapRef.current = null; };
  }, []);

  useEffect(() => {
    const map = mapRef.current!;
    const group = L.featureGroup().addTo(map);
    function draw() {
      group.clearLayers();
      const clusters: {point:L.Point; entries:Report[]}[] = [];
      for (const row of rows) {
        const coords = point(row);
        if (!coords || (region && row.region !== region)) continue;
        const pixel = map.latLngToLayerPoint(coords);
        const near = clusters.find(c => c.point.distanceTo(pixel) < 52);
        if (near) near.entries.push(row);
        else clusters.push({point:pixel, entries:[row]});
      }
      for (const {entries} of clusters) {
        const bounds = L.latLngBounds(entries.map(row => point(row)!));
        if (entries.length > 1 && map.getZoom() < 19 && !bounds.getNorthEast().equals(bounds.getSouthWest())) {
          const icon = L.divIcon({className:"report-pin report-group",html:"×"+entries.length,iconSize:[40,40]});
          L.marker(bounds.getCenter(), {icon,title:"Приблизить группу обращений"}).addTo(group)
            .on("click",()=>map.fitBounds(bounds,{padding:[45,45],maxZoom:19,animate:false}));
        } else {
          entries.forEach((row,i) => {
            const icon = L.divIcon({className:"report-pin",html:String(row.id),iconSize:[36,36],
              iconAnchor:[18-(i-(entries.length-1)/2)*38,36]});
            L.marker(point(row)!,{icon,title:row.title,alt:row.title}).addTo(group)
              .on("click",()=>select(row.id));
          });
        }
      }
    }
    map.on("zoomend",draw);
    draw();
    return () => { map.off("zoomend",draw); group.remove(); };
  }, [rows,region]);

  useEffect(() => {
    if (panel.current) panel.current.scrollTop = 0;
    const map = mapRef.current!;
    if (current) {
      const coords = point(current);
      if (coords) map.setView(coords,16,{animate:false});
      if (window.matchMedia("(max-width: 760px)").matches) panel.current?.scrollIntoView({block:"start"});
    } else {
      const bounds = L.latLngBounds([]);
      rows.forEach(row => {
        const coords = point(row);
        if (coords && (!region || row.region === region)) bounds.extend(coords);
      });
      if (bounds.isValid()) map.fitBounds(bounds,{padding:[40,45],maxZoom:15,animate:false});
    }
  },[current,region,rows]);

  return <main className="reports">
    <div className="reports-heading">
      <div><div className="eyebrow">Карта работ · Демо</div><h1>Выполненные обращения</h1></div>
      <select aria-label="Регион" value={region} onChange={e=>{select(undefined);setRegion(e.target.value);}}>
        <option value="">Все регионы</option>
        {[...new Set(rows.map(r=>r.region))].sort().map(r=>r && <option key={r}>{r}</option>)}
      </select>
    </div>
    <div className="reports-layout">
      <div ref={container} className="reports-map" aria-label="Карта выполненных обращений"/>
      <aside ref={panel} className="reports-panel" aria-live="polite">
        {current ? <>
          <button className="report-back" onClick={()=>select(undefined)}><ArrowLeft size={17}/>К списку работ</button>
          <div className="selection"><span>№ {current.id}</span><span className="role-label">Выполнено</span></div>
          <h2>{current.title}</h2>
          <strong>{current.category}</strong>
          <p>{[current.region,current.address].filter(Boolean).join(", ")}</p>
          <CreatedDate value={current.created_at} />
          <h3>Обращение</h3><div className="message">{current.description}</div>
          {current.reply && <><h3>Ответ администратора</h3><div className="message">{current.reply}</div></>}
          <div className="review-note"><strong>Отчёт ведомства</strong><ReplyDate value={current.department_replied_at} /><div className="message">{current.department_reply}</div></div>
          <div className="report-images">
            {(["before","after"] as const).map(kind => current[kind] && <a key={kind} href={api+"/completed/"+current.id+"/image/"+kind} target="_blank" rel="noreferrer">
              <img src={api+"/completed/"+current.id+"/image/"+kind} alt={kind==="before"?"Фото обращения":"Фото результата"}/>
              {kind==="before"?"До работ":"После работ"}
            </a>)}
          </div>
        </> : <>
          <h2>Отчёты · {shown.length}</h2>
          <p>{status || "Выберите метку на карте или обращение из списка."}</p>
          {shown.map(row=><button key={row.id} className="report-item" onClick={()=>select(row.id)}>
            <span>№ {row.id} · {row.category}</span>
            <strong>{row.title}</strong>
            <CreatedDate value={row.created_at} />
            <ReplyDate value={row.department_replied_at} />
            <span><MapPin size={14}/> {row.address || row.region} {!point(row) && "· Без метки"}</span>
            <ChevronRight className="report-next" size={18}/>
          </button>)}
        </>}
      </aside>
    </div>
  </main>;
}
