import { CreatedDate, ReplyDate } from "./ReplyDate";
import { AddressMap } from "./AddressMap";
import { request } from "./request";
import { useEffect, useRef, useState } from "react";
import { GraduationCap, Waves, House, HeartPulse, ShieldCheck, HandHeart,
  Bus, Trees, Construction, Store, Route, Ellipsis, Sparkles, Check, Search,
  type LucideIcon } from "lucide-react";

const icons: Record<string, LucideIcon> = {
  house: House, street: Route, bus: Bus, park: Trees, water: Waves, construction: Construction,
  health: HeartPulse, school: GraduationCap, social: HandHeart, safety: ShieldCheck,
  shop: Store, other: Ellipsis,
};
const hints: Record<string,string> = {
  house: "Вывоз мусора, освещение, отопление, вода",
  street: "Ямы, переходы, уборка снега",
  bus: "Остановки, маршруты, расписание",
  park: "Дворы, парки, детские площадки",
  water: "Свалки, загрязнение воздуха и водоёмов",
  construction: "Стройплощадки, ремонт, нарушения",
  health: "Больницы, поликлиники, запись к врачу",
  school: "Школы, детские сады, кружки",
  social: "Пособия, льготы, доступная среда",
  safety: "Шум, порядок, опасные объекты",
  shop: "Магазины, рынки, реклама",
  other: "Категорию определит администратор",
};
const statuses = { new: "Новое", in_progress: "В работе", completed: "Завершено", rejected: "Отклонено" };
type Options = {regions: string[], categories: Record<string,string>};
type Entry = {id:number, created_at:string|null, unread_reply:boolean, photo_id:number|null, reply_photo_id:number|null, latitude:number|null, longitude:number|null, reply:string|null, department_reply:string|null, department_replied_at:string|null, awaiting_category:boolean, title:string, description:string, region:string|null,
  category:string, address:string|null, status:keyof typeof statuses};

export default function Appeals({history, back, showHistory}: {
  history:boolean, back:()=>void, showHistory:()=>void
}) {
  const [options, setOptions] = useState<Options>();
  const deleted = useRef(new Set<number>());
  const [deleteNote, setDeleteNote] = useState("");
  const [items, setItems] = useState<Entry[]>();
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<number>();
  const item = items?.find(entry => entry.id === selected);
  const version = item?.reply_photo_id;
  useEffect(() => {
    if (!selected || !version || !item?.unread_reply) return;
    request<{read:boolean}>(`/${selected}/read/${version}`, {}).then(result => {
      if (!result.read) return;
      setItems(list => list?.map(row => row.id === selected && row.reply_photo_id === version
        ? {...row, unread_reply:false} : row));
      window.dispatchEvent(new Event("appeal-read"));
    }).catch(() => setError("Не удалось отметить ответ прочитанным."));
  }, [selected, version, item?.unread_reply]);
  const [region, setRegion] = useState("");
  const [category, setCategory] = useState("");
  const [query, setQuery] = useState("");
  const [number, setNumber] = useState<number>();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!history) {
      request<Options>("/options").then(setOptions).catch(() => setError("Не удалось загрузить категории."));
      return;
    }
    let stopped = false;
    async function refresh() {
      try {
        const list = await request<Entry[]>();
        if (!stopped) { setItems(list.filter(item => !deleted.current.has(item.id))); setError(""); }
      } catch {
        if (!stopped) setError("Не удалось обновить историю обращений.");
      }
    }
    void refresh();
    const timer = window.setInterval(refresh, 15000);
    return () => { stopped = true; window.clearInterval(timer); };
  }, [history]);

  const choices = Object.entries(options?.categories ?? {}).filter(([key, label]) =>
    key === "other" || (label + " " + hints[key]).toLowerCase().includes(query.trim().toLowerCase()));

  return <main className="appeals">
    <button className="back-button" onClick={back} disabled={busy}>← Личный кабинет</button>
    <h1>{history ? "Мои обращения" : number ? "Обращение принято" : "Новое обращение"}</h1>
    {history ? <>
      {deleteNote && <p role="status" className="review-note">{deleteNote}</p>}
      {!items && !error && <p>Загружаем обращения…</p>}
      {items?.length === 0 && <p>У вас пока нет обращений.</p>}
      <CaseGrid rows={items ?? []} role="citizen" open={row => setSelected(row.id)} />
      {item && <CaseDialog key={item.id} row={item} close={() => setSelected(undefined)}>
        <button type="button" className="delete-appeal" disabled={busy} onClick={async () => {
          if (!window.confirm(`Удалить обращение № ${item.id} «${item.title}»? Ответы и фотографии тоже будут удалены из системы. Отменить действие нельзя.`)) return;
          setBusy(true);
          try {
            await request("/" + item.id, undefined, "DELETE");
            deleted.current.add(item.id);
            setSelected(undefined);
            window.dispatchEvent(new Event("appeal-read"));
            setItems(list => list?.filter(row => row.id !== item.id));
            setDeleteNote(`Обращение № ${item.id} удалено.`);
          } catch (err) {
            setDeleteNote(err instanceof TypeError ? "Не удалось подтвердить удаление. Проверьте соединение и список обращений." : (err as Error).message);
          } finally { setBusy(false); }
        }}>Удалить обращение</button>
      </CaseDialog>}
    </> : number ? <section className="dashboard-card">
      <h2>№ {number} · {category === "Ещё" ? "Передано администратору" : category}</h2>
      <p>{region}. Обращение сохранено в учебной системе. За пределы демоверсии данные не отправляются.</p>
      <button className="primary-button" onClick={showHistory}>Мои обращения</button>
    </section> : options ? <>
      <section className="dashboard-card">
        <h2><label htmlFor="region">1. Регион</label></h2>
        <select id="region" disabled={busy} value={region} onChange={e => {
          setRegion(e.target.value); setCategory(""); setQuery(""); setError("");
        }}>
          <option value="">Выберите регион</option>
          {options.regions.map(r => <option key={r}>{r}</option>)}
        </select>
      </section>
      {region && <section className="dashboard-card">
        <h2>2. Категория</h2>
        {category ? <div className="selection"><strong>{category}</strong>
          <button disabled={busy} onClick={() => setCategory("")}>Изменить</button></div> : <>
          <label className="search"><Search size={19}/>
            <input type="search" aria-label="Поиск категории" placeholder="Найти категорию"
              value={query} onChange={e => setQuery(e.target.value)} />
          </label>
          <div className="categories">
            {choices.map(([key,label]) => {
              const Icon = icons[key] ?? Ellipsis;
              return <button key={key} onClick={() => setCategory(label)}>
                <Icon size={34} strokeWidth={1.5}/>{label}<small>{hints[key]}</small>
              </button>;
            })}
          </div>
        </>}
      </section>}
      <form hidden={!category} className="dashboard-card" onSubmit={async e => {
        e.preventDefault();
        if (busy || !region || !category) return;
        const form = new FormData(e.currentTarget);
        if (form.has("missingPoint")) {
          setError("Выберите место на карте и дождитесь определения адреса."); return;
        }
        const fields = Object.fromEntries([...form].filter(([key]) =>
          ["latitude","longitude","title","description","reply","region","category","status"].includes(key)));
        if (Object.values(fields).some(v => !String(v).trim())) {
          setError("Заполните все поля без пустых строк."); return;
        }
        setBusy(true); setError("");
        try {
          const upload = new FormData();
          upload.set("payload", JSON.stringify({...fields, region, category}));
          upload.set("photo", form.get("photo")!);
          const saved = await request<{id:number}>("", upload);
          setNumber(saved.id); window.scrollTo(0,0);
        } catch (err) {
          setError(err instanceof TypeError ? "Сервер недоступен. Проверьте историю перед повторной отправкой." : (err as Error).message);
        } finally { setBusy(false); }
      }}>
        <h2>3. Описание проблемы</h2>
        {category === "Ещё" && <p>Опишите проблему своими словами. Администратор уточнит текст и назначит категорию.</p>}
        {category && <AddressMap key={region} region={region}/>}
        <label>Тема<input required name="title" maxLength={200} placeholder="Не работает фонарь" /></label>
        <label>Текст обращения<textarea name="description" rows={5} required maxLength={5000}
          placeholder="Что произошло, когда вы это заметили и что нужно исправить?" /></label>
        <button type="button" className="demo-fill" disabled><Sparkles size={17}/> Сгенерировать обращение · Скоро</button>
        <PhotoField required />
        <p>Обращение останется в учебной системе. Используйте тестовые данные.</p>
        <button className="primary-button" disabled={busy}><Check size={18}/>{busy ? "Отправляем…" : "Отправить обращение"}</button>
      </form>
    </> : !error && <p>Загружаем регионы…</p>}
    {error && <p role="alert" className="error-message">{error}</p>}
  </main>;
}

export function Review({back}: {back:()=>void}) {
  const [rows, setRows] = useState<Entry[]>([]);
  const [options, setOptions] = useState<Options>();
  const [editRegion, setEditRegion] = useState("");
  const [active, setActive] = useState<number>();
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [other, setOther] = useState(false);
  const pending = (row: Entry) => row.awaiting_category;
  const special = rows.filter(pending);
  const visible = other ? special : rows;
  const row = visible.find(entry => entry.id === active);
  const [assigning, setAssigning] = useState(false);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let cancelled = false;
    Promise.all([request<Entry[]>("/review"), request<Options>("/options")])
      .then(([list, catalog]) => {
        if (cancelled) return;
        setRows(list);
        setOptions(catalog);
        setActive(undefined);
      })
      .catch(() => {
        if (!cancelled) setError("Не удалось загрузить очередь. Проверьте соединение и вход администратора.");
      })
      .finally(() => { if (!cancelled) setBusy(false); });
    const timer = window.setInterval(() => {
      request<Entry[]>("/review").then(list => {
        if (!cancelled) setRows(list);
      }).catch(() => { if (!cancelled) setError("Список не обновился. Проверьте соединение."); });
    }, 15000);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, [revision]);

  return <main className="appeals">
    <div className="selection">
      <button onClick={back}>← Личный кабинет</button>
      <button disabled={busy} onClick={() => {setBusy(true); setError(""); setRevision(v => v + 1);}}>Обновить список</button>
    </div>
    <h1>Обращения граждан</h1>
    <div className="review-tabs">
      <button aria-pressed={!other} onClick={() => setOther(false)}>Все обращения · {rows.length}</button>
      <button aria-pressed={other} onClick={() => setOther(true)}>Ещё · {special.length}</button>
    </div>
    <p>{other ? "После назначения категории обращение останется в разделе «Все обращения» только для просмотра." :
      "Все обращения по дате поступления, начиная с последних."}</p>
    {notice && <p role="status" className="review-note">{notice}</p>}
    {error && !active && <p role="alert" className="error-message">{error}</p>}
    {busy && !options && <p>Загружаем очередь…</p>}
    {options && !visible.length && <p className="review-note">Здесь пока нет обращений.</p>}
    <CaseGrid rows={visible} role="admin" open={entry => {
      setAssigning(false);
      setEditRegion(entry.region ?? "");
      setActive(entry.id);
      setError("");
      setNotice("");
    }} />
    {row && <CaseDialog key={row.id} row={row} busy={busy} editMap={pending(row)}
      close={() => {setActive(undefined); setError("");}}>
      {!pending(row) ?
        <div className="review-note">Только просмотр. Обращение передано в учебное ведомство. Реальная отправка отключена.</div> :
        <form onSubmit={async e => {
          e.preventDefault();
          if (busy) return;
          const form = new FormData(e.currentTarget);
        if (form.has("missingPoint")) {
          setError("Выберите место на карте и дождитесь определения адреса."); return;
        }
        const fields = Object.fromEntries([...form].filter(([key]) =>
          ["latitude","longitude","title","description","reply","region","category","status"].includes(key)));
          setBusy(true); setError("");
          try {
            const updated = await request<Entry>("/review/" + row.id, fields, "PUT");
            setRows(list => list.map(item => item.id === row.id ? updated : item));
            setActive(undefined);
            setNotice("№ " + row.id + " · " + fields.category + " · " + (updated.awaiting_category ? statuses[updated.status] : "Направлено в ведомство · Демо"));
            window.scrollTo(0,0);
          } catch (err) {
            setError(err instanceof TypeError ? "Сервер недоступен" : (err as Error).message);
          } finally { setBusy(false); }
        }}>
          <label>Категория<select name="category" required onChange={e => setAssigning(e.target.value !== "Ещё")} defaultValue={pending(row) ? "Ещё" : row.category}>
            {pending(row) && <option value="Ещё">Ещё · Без категории</option>}
            {Object.entries(options?.categories ?? {}).filter(([key]) => key !== "other")
              .map(([key,label]) => <option key={key}>{label}</option>)}
          </select></label>
          {assigning ? <div className="review-note">
            После сохранения статус изменится на «В работе». Обращение будет направлено в ведомство в деморежиме. Дальнейшие правки станут недоступны.
            <input type="hidden" name="status" value="in_progress" />
          </div> : <label>Статус<select name="status" defaultValue={row.status}>
            {Object.entries(statuses).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
          </select></label>}
          <label>Регион<select name="region" value={editRegion} onChange={e => setEditRegion(e.target.value)} required>
            {options?.regions.map(region => <option key={region}>{region}</option>)}
          </select></label>
          <AddressMap key={editRegion} region={editRegion} initial={editRegion === row.region ? row : undefined}/>
          <label>Тема<input name="title" required maxLength={200} defaultValue={row.title}/></label>
          <label>Текст обращения<textarea name="description" rows={5} required maxLength={5000}
            defaultValue={row.description}/></label>
          <label>Ответ пользователю<textarea name="reply" rows={4} maxLength={5000}
            defaultValue={row.reply ?? ""} placeholder="Ответ появится в разделе «Мои обращения»" /></label>
          <p>Исходный текст сохранится в системе. Автор увидит обновлённую версию.</p>
          {error && <p role="alert" className="error-message">{error}</p>}
          <div className="selection">
            <button disabled={busy} className="primary-button">{assigning ? "Направить в ведомство · Демо" : "Сохранить изменения"}</button>
            <button type="button" disabled={busy} onClick={() => {setActive(undefined); setError("");}}>Отмена</button>
          </div>
        </form>}
    </CaseDialog>}
  </main>;
}

type Inbox = {region:string; category:string; items:Entry[]};

export function Department({back}: {back:()=>void}) {
  const [replyChanged, setReplyChanged] = useState(false);
  const [inbox, setInbox] = useState<Inbox>();
  const [revision, setRevision] = useState(0);
  const [active, setActive] = useState<number>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    let stopped = false;
    async function refresh() {
      try {
        const data = await request<Inbox>("/department");
        if (!stopped) setInbox(data);
      } catch {
        if (!stopped) setMessage("Не удалось загрузить обращения. Проверьте подключение и вход.");
      }
    }
    void refresh();
    const timer = window.setInterval(refresh, 15000);
    return () => { stopped = true; window.clearInterval(timer); };
  }, [revision]);

  const row = inbox?.items.find(entry => entry.id === active);
  return <main className="appeals">
    <div className="selection">
      <button onClick={back}>← Личный кабинет</button>
      <button disabled={busy} onClick={() => {setMessage(""); setRevision(v => v + 1);}}>Обновить список</button>
    </div>
    <h1>Обращения ведомства</h1>
    {inbox && <span className="role-label">{inbox.region} · {inbox.category} · {inbox.items.length}</span>}
    {message && <p role="status" className="review-note">{message}</p>}
    {!inbox && !message && <p>Загружаем обращения…</p>}
    {inbox?.items.length === 0 && <p className="review-note">В ваше ведомство пока не поступало обращений.</p>}
    <CaseGrid rows={inbox?.items ?? []} role="employee" open={entry => {
      setMessage("");
      setReplyChanged(false);
      setActive(entry.id);
    }} />
    {row && <CaseDialog key={row.id} row={row} busy={busy} close={() => setActive(undefined)}>
        <form onSubmit={async e => {
          e.preventDefault();
          if (busy) return;
          const fields = new FormData(e.currentTarget);
          if (!(fields.get("photo") as File)?.size) fields.delete("photo");
          setBusy(true);
          try {
            const updated = await request<Entry>("/department/" + row.id, fields, "PATCH");
            setInbox(old => old && ({...old, items:old.items.map(item => item.id === row.id ? updated : item)}));
            setActive(undefined);
            setRevision(v => v + 1);
            setMessage("Обращение № " + row.id + " обновлено. Изменения видны гражданину.");
            window.scrollTo(0,0);
          } catch (err) { setMessage((err as Error).message); }
          finally { setBusy(false); }
        }}>
          <label>Статус<select name="status" defaultValue={row.status}>
            {Object.entries(statuses).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
          </select></label>
          <label>Ответ гражданину<textarea name="department_reply" onChange={e => setReplyChanged(e.target.value.trim() !== (row.department_reply ?? ""))} rows={5} maxLength={5000}
            defaultValue={row.department_reply ?? ""} placeholder="Ответ появится в разделе «Мои обращения»" /></label>
          <PhotoField required={replyChanged} />
          <p>При новом или изменённом ответе обязательны текст и фото. Для смены статуса фото не требуется.</p>
          {message && <div role="alert" className="error-message">{message}</div>}
          <div className="selection">
            <button disabled={busy} className="primary-button">Сохранить</button>
            <button type="button" disabled={busy} onClick={() => setActive(undefined)}>Отмена</button>
          </div>
        </form>
    </CaseDialog>}
  </main>;
}

function PhotoField({required}: {required:boolean}) {
  const [file, setFile] = useState<File>();
  return <label>Фотография {required && "· обязательно"}
    <input type="file" name="photo" required={required} accept="image/jpeg,image/png,image/webp"
      onChange={e => {
        const selected = e.target.files?.[0];
        const large = selected && selected.size > 10 * 1024 * 1024;
        e.target.setCustomValidity(large ? "Максимальный размер — 10 МБ" : "");
        setFile(large ? undefined : selected);
      }} />
    <small>JPEG, PNG или WebP · до 10 МБ и 32 Мп</small>
    {file && <Preview blob={file} title="Выбранное фото" />}
  </label>;
}

function Preview({blob,title}: {blob:Blob; title:string}) {
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const src = URL.createObjectURL(blob);
    if (image.current) image.current.src = src;
    return () => URL.revokeObjectURL(src);
  },[blob]);
  return <img className="appeal-photo" ref={image} alt={title}/>;
}

function Attachment({id,photo,title}: {id:number;photo:number;title:string}) {
  const [blob,setBlob] = useState<Blob>();
  const [failed,setFailed] = useState(false);
  return <details className="attachment" onToggle={async e => {
    if (!e.currentTarget.open || blob) return;
    try {
      const result = await fetch("http://127.0.0.1:8000/api/appeals/" + id + "/photos/" + photo,
        {headers:{Authorization:"Bearer " + sessionStorage.getItem("access_token")}});
      if (!result.ok) throw Error();
      setBlob(await result.blob());
    } catch { setFailed(true); }
  }}>
    <summary>{title}</summary>
    {blob ? <Preview blob={blob} title={title}/> : failed ? "Не удалось загрузить фото" : "Загружаем…"}
  </details>;
}

function CaseGrid({rows, role, open}: {
  rows:Entry[]; role:"citizen"|"admin"|"employee"; open:(row:Entry)=>void
}) {
  return (
      <div className="case-grid">
        {rows.map(row => <button key={row.id} className="case-card" onClick={() => open(row)}>
          <span className="selection"><span>№ {row.id}</span><span className="role-label">{statuses[row.status]}</span></span>
          <strong>{row.title}</strong>
          <span>{row.category} · {row.address || row.region}</span>
          <CreatedDate value={row.created_at} />
          {row.department_reply && <ReplyDate value={row.department_replied_at} />}
          <span className="case-bottom">
            {role === "admin" ? (row.awaiting_category ? "Разобрать обращение" : "Только просмотр") :
              role === "employee" ? (row.department_reply ? "Открыть ответ" : "Рассмотреть обращение") :
              row.unread_reply ? <span className="coming-soon">Новый ответ ведомства</span> :
              row.department_reply ? "Ответ ведомства" : row.awaiting_category ? "У администратора" : "Подробнее"}
            <span aria-hidden="true">→</span>
          </span>
        </button>)}
      </div>
  );
}

function CaseDialog({row,close,children,busy=false,editMap=false}: {
  row:Entry; close:()=>void; children:React.ReactNode; busy?:boolean; editMap?:boolean
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return <dialog className="case-dialog" ref={ref} aria-labelledby="case-title"
    onCancel={e => { e.preventDefault(); if (!busy) close(); }}
    onClick={e => { if (!busy && e.target === e.currentTarget) close(); }}>
    <article>
      <div className="selection case-head">
        <span>Обращение № {row.id}</span>
        <span className="role-label">{statuses[row.status]}</span>
        <button disabled={busy} aria-label="Закрыть" onClick={close}>×</button>
      </div>
      <h2 id="case-title">{row.title}</h2>
      <CreatedDate value={row.created_at} />
      <p>{row.category} · {row.awaiting_category ? "На проверке у администратора" : "Направлено в ведомство · Демо"}</p>
      <p className="message">{row.description}</p>
      {row.photo_id && <Attachment id={row.id} photo={row.photo_id} title="Фото гражданина"/>}
      {row.reply && <div className="review-note"><strong>Ответ администратора</strong>
        <p className="message">{row.reply}</p></div>}
      {row.department_reply && <div className="review-note"><strong>Ответ ведомства · {row.category}</strong>
        <ReplyDate value={row.department_replied_at} />
        <p className="message">{row.department_reply}</p>
        {row.reply_photo_id && <Attachment key={row.reply_photo_id} id={row.id} photo={row.reply_photo_id} title="Фото ведомства"/>}
      </div>}
      <p>{[row.region,row.address].filter(Boolean).join(", ")}</p>
      {!editMap && row.latitude != null && row.longitude != null &&
        <AddressMap region={row.region ?? ""} initial={row} readOnly />}
      {children}
    </article>
  </dialog>;
}
