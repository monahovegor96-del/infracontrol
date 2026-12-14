import { useState } from "react";
import { ArrowRight, ShieldCheck, Building2, LockKeyhole, LogOut } from "lucide-react";
import "./App.css";

type User = {
  id: number;
  full_name: string;
  email: string;
  role: string;
};

type Page = "home" | "esia" | "dashboard";

function App() {
  const [page, setPage] = useState<Page>("home");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function login() {
    setError("");

    if (fullName.trim().length < 2 || !email.includes("@")) {
      setError("Проверьте имя и электронную почту.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("http://localhost:8000/api/auth/esia/mock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          esia_id: `demo-${email.toLowerCase()}`,
          full_name: fullName.trim(),
          email: email.trim().toLowerCase(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Ошибка авторизации.");
      }

      sessionStorage.setItem("access_token", data.access_token);
      setUser(data.user);
      setPage("dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка соединения.");
    } finally {
      setLoading(false);
    }
  }

  function logout() {
    sessionStorage.removeItem("access_token");
    setUser(null);
    setPage("home");
    setFullName("");
    setEmail("");
  }

  return (
    <div className="app">
      <header className="header">
        <div className="header-inner">
          <div className="brand" onClick={() => setPage("home")}>
            <div className="brand-icon"><Building2 size={23} /></div>
            <div>
              <div className="brand-name">ИнфраКонтроль</div>
              <div className="brand-caption">ГОРОДСКАЯ СРЕДА ПОД КОНТРОЛЕМ</div>
            </div>
          </div>

          {page === "dashboard" && (
            <button className="logout-button" onClick={logout}>
              <LogOut size={17} /> Выйти
            </button>
          )}
        </div>
      </header>

      {page === "home" && (
        <main className="hero">
          <div className="hero-content">
            <div className="eyebrow">
              <span className="eyebrow-line" />
              ЦИФРОВАЯ ГОРОДСКАЯ СРЕДА
            </div>

            <h1>
              Сделаем город
              <br />
              <span>лучше вместе.</span>
            </h1>

            <p className="hero-description">
              Единая платформа для обращений граждан
              по вопросам городской инфраструктуры.
            </p>

            <button className="primary-button" onClick={() => setPage("esia")}>
              <ShieldCheck size={19} />
              Войти через Госуслуги
              <ArrowRight size={18} />
            </button>

            <div className="demo-note">
              <LockKeyhole size={14} />
              Демонстрационная авторизация · Учебный проект
            </div>
          </div>

          <div className="hero-visual">
            <div className="visual-glow" />
            <div className="city-card">
              <div className="city-card-top">
                <div>
                  <div className="mini-label">ИНФРАСТРУКТУРА</div>
                  <div className="city-card-title">ИнфраКонтроль</div>
                </div>
                <div className="city-icon"><Building2 size={23} /></div>
              </div>

              <div className="city-illustration">
                <div className="sun" />
                <div className="building building-one" />
                <div className="building building-two" />
                <div className="building building-three" />
                <div className="building building-four" />
                <div className="road" />
                <div className="road-line" />
              </div>

              <div className="city-card-bottom">
                <span className="city-status-dot" />
                <span>Городская инфраструктура</span>
              </div>
            </div>
          </div>
        </main>
      )}

      {page === "esia" && (
        <main className="auth-page">
          <div className="auth-card">
            <button className="back-button" onClick={() => setPage("home")}>
              ← Назад
            </button>

            <div className="esia-logo">госуслуги</div>
            <div className="auth-divider" />

            <h1>Демонстрационная ЕСИА</h1>
            <p className="auth-description">
              Введите тестовые данные для входа в ИнфраКонтроль.
              Не используйте пароль от настоящих Госуслуг.
            </p>

            <label>Фамилия, имя, отчество</label>
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Иванов Иван Иванович"
            />

            <label>Электронная почта</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="example@mail.ru"
            />

            {error && <div className="error-message">{error}</div>}

            <button
              className="primary-button auth-submit"
              onClick={login}
              disabled={loading}
            >
              {loading ? "Выполняется вход..." : "Продолжить"}
              {!loading && <ArrowRight size={18} />}
            </button>

            <div className="auth-footnote">
              <LockKeyhole size={14} />
              Учебная имитация авторизации
            </div>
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
              {user.role === "admin" ? "Администратор" : "Гражданин"}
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
            <div className="dashboard-card">
              <h3>Мои обращения</h3>
              <p>История и статусы обращений.</p>
              <span className="coming-soon">Скоро</span>
            </div>

            <div className="dashboard-card">
              <h3>Новое обращение</h3>
              <p>Сообщить о городской проблеме.</p>
              <span className="coming-soon">Скоро</span>
            </div>

            {user.role === "admin" && (
              <div className="dashboard-card">
                <h3>Управление системой</h3>
                <p>Работа с обращениями граждан.</p>
                <span className="coming-soon">Скоро</span>
              </div>
            )}
          </div>
        </main>
      )}

      <footer className="footer">
        <div className="footer-inner">
          <span>© 2026 ИнфраКонтроль</span>
          <span>Учебный проект</span>
        </div>
      </footer>
    </div>
  );
}

export default App;
