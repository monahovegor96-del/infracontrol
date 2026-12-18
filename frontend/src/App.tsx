import Completed from "./Completed";
import Appeals, { Review, Department } from "./Appeals";
import { request } from "./request";
import { useEffect, useState } from "react";
import { ArrowRight, Building2, LogOut } from "lucide-react";
import "./App.css";

type User = {
  id: number;
  full_name: string;
  email: string;
  role: string;
};

type Page = "home" | "esia" | "dashboard" | "new" | "history" | "review" | "department";

function App() {
  const [reports, setReports] = useState(location.hash === "#/completed");
  useEffect(() => {
    const navigate = () => {
      setReports(location.hash === "#/completed");
      window.scrollTo(0,0);
    };
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, []);
  const [page, setPage] = useState<Page>("home");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [user, setUser] = useState<User | null>(null);
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    if (user?.role !== "citizen") return;
    let stopped = false;
    async function refresh() {
      try {
        const count = await request<number>("/unread");
        if (!stopped) setUnread(count);
      } catch { /* Retry on next poll. */ }
    }
    void refresh();
    const timer = window.setInterval(refresh, 15000);
    window.addEventListener("appeal-read", refresh);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      window.removeEventListener("appeal-read", refresh);
    };
  }, [user]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [departments, setDepartments] = useState<Record<string,string>>({});
  const [regions, setRegions] = useState<string[]>([]);
  const [employeeRegion, setEmployeeRegion] = useState("");
  const [department, setDepartment] = useState("house");

  async function openDepartments() {
    try {
      const response = await fetch("http://127.0.0.1:8000/api/appeals/options");
      if (!response.ok) throw Error();
      const catalog = await response.json();
      setDepartments(catalog.categories);
      setRegions(catalog.regions);
    } catch { setError("Не удалось загрузить список ведомств."); }
  }

  async function login(admin = false, employee = false) {
    const name = employee ? "Сотрудник ведомства" : admin ? "Администратор" : fullName.trim();
    const mail = employee ? `department.${department}@example.com` : admin ? "admin.review@example.com" : email.trim().toLowerCase();
    setError("");

    if (name.length < 2 || !mail.includes("@")) {
      setError("Проверьте имя и электронную почту.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("http://127.0.0.1:8000/api/auth/esia/mock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          esia_id: `demo-${mail}`,
          full_name: name,
          email: mail,
          region: employee ? employeeRegion : undefined,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Ошибка авторизации.");
      }

      sessionStorage.setItem("access_token", data.access_token);
      setUser(data.user);
      setPage(data.user.role === "employee" ? "department" : data.user.role === "admin" ? "review" : "dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка соединения.");
    } finally {
      setLoading(false);
    }
  }

  function logout() {
    location.hash = "";
    sessionStorage.removeItem("access_token");
    setUser(null);
    setUnread(0);
    setPage("home");
    setFullName("");
    setEmail("");
  }

  return (
    <div className="app">
      <header className="header">
        <div className="header-inner">
          <button className="brand" onClick={() => {location.hash = ""; setPage(user ? "dashboard" : "home");}}>
            <span className="brand-icon"><Building2 size={23} /></span>
            ИнфраКонтроль
          </button>
          <a className="reports-link" href={reports ? "#" : "#/completed"}>
            {reports ? "← Назад" : "Карта работ"}
          </a>
          {user && (
            <button className="logout-button" onClick={logout}>
              <LogOut size={17} /> Выйти
            </button>
          )}
        </div>
      </header>

      {reports ? <Completed /> : <>
      {page === "home" && (
        <main className="hero">
          <div className="hero-content">
            <div className="eyebrow">Городская среда</div>
            <h1>Сделаем город<br /><span>лучше вместе</span></h1>
            <p className="hero-description">
              Сообщайте о проблемах во дворе, на улице или в парке и следите за ходом обращения.
            </p>
            <button className="primary-button" onClick={() => setPage("esia")}>
              Попробовать демоверсию <ArrowRight size={20} />
            </button>
            <p className="demo-note">Демонстрация регистрации через ЕСИА</p>
          </div>
          <img className="city" src="/city.svg" alt="" />
        </main>
      )}

      {page === "esia" && (
        <main className="auth-page">
          <div className="auth-card">
            <button className="back-button" onClick={() => setPage("home")}>
              ← Назад
            </button>

            <h1>Регистрация через ЕСИА</h1>
            <p className="auth-description">
              Это демонстрация. Используйте вымышленные данные. Подключения к ЕСИА нет.
            </p>

            <button
              type="button"
              className="demo-fill"
              disabled={loading}
              onClick={() => {
                setFullName("Иванов Иван Иванович");
                setEmail("ivan.demo@example.com");
                setError("");
              }}
            >
              Заполнить тестовыми данными
            </button>

            <label htmlFor="name">Фамилия, имя, отчество</label>
            <input
              id="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Иванов Иван Иванович"
            />

            <label htmlFor="email">Электронная почта</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="example@mail.ru"
            />

            {error && <div className="error-message">{error}</div>}

            <button
              className="primary-button auth-submit"
              onClick={() => login()}
              disabled={loading}
            >
              {loading ? "Выполняется вход..." : "Продолжить"}
              {!loading && <ArrowRight size={18} />}
            </button>
            <button className="demo-fill admin-login" disabled={loading} onClick={() => login(true)}>
              Войти как администратор · Демо
            </button>
            {Object.keys(departments).length === 0 ?
              <button className="demo-fill admin-login" onClick={openDepartments}>Сотрудник ведомства · Демо</button> :
              <>
                <label htmlFor="employee-region">Регион работы</label>
                <select id="employee-region" value={employeeRegion} onChange={e => setEmployeeRegion(e.target.value)}>
                  <option value="">Выберите регион</option>
                  {regions.map(region => <option key={region}>{region}</option>)}
                </select>
                <label htmlFor="department">Учебное ведомство</label>
                <select id="department" value={department} onChange={e => setDepartment(e.target.value)}>
                  {Object.entries(departments).filter(([key]) => key !== "other").map(([key,label]) =>
                    <option key={key} value={key}>{label}</option>)}
                </select>
                <button className="primary-button auth-submit" disabled={loading || !employeeRegion} onClick={() => login(false,true)}>
                  Войти как сотрудник
                </button>
              </>}

          </div>
        </main>
      )}

      {page === "dashboard" && user && (
        <main className="dashboard">
          <div className="dashboard-heading">
            <div>
              <div className="eyebrow">ЛИЧНЫЙ КАБИНЕТ</div>
              <h1>Здравствуйте, {user.full_name.split(" ")[1] || user.full_name}!</h1>
            </div>
            <span className="role-label">
              {user.role === "employee" ? "Сотрудник ведомства" : user.role === "admin" ? "Администратор" : "Гражданин"}
            </span>
          </div>

          <div className="profile-card">
            <div className="profile-avatar">
              {user.full_name.charAt(0).toUpperCase()}
            </div>
            <div>
              <strong>{user.full_name}</strong>
              <span>{user.email}</span>
            </div>
          </div>

          <div className="dashboard-grid">
            {user.role === "citizen" && (
              <div className="dashboard-card">
                <h3>Мои обращения</h3>
                <p aria-live="polite">{unread ? `Новые ответы ведомств · ${unread}` : "История и статусы обращений."}</p>
                <button className="primary-button" onClick={() => setPage("history")}> Открыть историю <ArrowRight size={18} /></button>
              </div>
            )}
            {user.role === "citizen" && (
              <div className="dashboard-card">
                <h3>Новое обращение</h3>
                <p>Сообщить о городской проблеме.</p>
                <button className="primary-button" onClick={() => setPage("new")}>Создать обращение <ArrowRight size={18} /></button>
              </div>
            )}

            {user.role === "employee" && <div className="dashboard-card">
              <h3>Обращения ведомства</h3>
              <p>Проверяйте обращения и отвечайте гражданам.</p>
              <button className="primary-button" onClick={() => setPage("department")}>Открыть обращения</button>
            </div>}
            {user.role === "admin" && (
              <div className="dashboard-card">
                <h3>Управление системой</h3>
                <p>Работа с обращениями граждан.</p>
                <button className="primary-button" onClick={() => setPage("review")}>Все обращения</button>
              </div>
            )}
          </div>
        </main>
      )}

      {user?.role === "citizen" && (page === "new" || page === "history") && (
        <Appeals key={page} history={page === "history"} back={() => setPage("dashboard")}
          showHistory={() => setPage("history")} />
      )}

      {page === "review" && user?.role === "admin" && (
        <Review back={() => setPage("dashboard")} />
      )}

      {page === "department" && user?.role === "employee" && (
        <Department back={() => setPage("dashboard")} />
      )}

      </>}
      <footer className="footer">
        <div className="footer-inner">
          <span>© 2026 ИнфраКонтроль</span>
          <span>Демонстрационная версия</span>
        </div>
      </footer>
    </div>
  );
}

export default App;
