import { lazy, Suspense } from "react";
import Calculator from "./Calculator.jsx";
import useStudio from "./useStudio.js";
import logo from "./logo-3d-price-white.png";

const Settings = lazy(() => import("./Settings.jsx"));
const History = lazy(() => import("./History.jsx"));
const navigation = [
  { id: "calculator", icon: "◈", label: "Calculadora" },
  { id: "history", icon: "▤", label: "Orçamentos salvos" },
  { id: "settings", icon: "⚙", label: "Configurações" },
];
export default function App() {
  const studio = useStudio();
  return (
    <div className="shell flex min-h-screen max-[750px]:block max-[750px]:pb-[62px]">
      <aside className="sidebar">
        <div className="brand">
          <img className="brand-logo" src={logo} alt="3D Price" />
        </div>
        <p className="aside-label">MENU PRINCIPAL</p>
        <nav
          aria-label="Menu principal"
          className="flex flex-col gap-[9px] max-[750px]:flex-row max-[750px]:w-full"
        >
          {navigation.map((item) => (
            <button
              key={item.id}
              className={`nav ${studio.page === item.id ? "active" : ""}`}
              aria-current={studio.page === item.id ? "page" : undefined}
              onClick={() => studio.setPage(item.id)}
            >
              {item.icon} <span>{item.label}</span>
              {item.id === "history" && (
                <span className="count">{studio.settings.quotes.length}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="aside-bottom">
          <div className="dot" />
          <div>
            <strong>Dados locais</strong>
            <small>Salvos neste navegador</small>
          </div>
        </div>
      </aside>
      <main className="main">
        <header className="top">
          <div className="top-tag">
            <img className="mobile-brand-logo" src={logo} alt="3D Price" />
            <span className="signal" />
            <span className="studio-title">SEU ESTÚDIO 3D</span>
          </div>
          <div className="top-side">Calculadora inteligente · v5.1</div>
        </header>
        <Suspense
          fallback={
            <p className="helper" role="status">
              Carregando…
            </p>
          }
        >
          {studio.page === "calculator" ? (
            <Calculator studio={studio} />
          ) : studio.page === "history" ? (
            <History studio={studio} />
          ) : (
            <Settings studio={studio} />
          )}
        </Suspense>
        <footer>
          3D Price <span>•</span> Seus cálculos permanecem neste navegador. Faça
          backups periódicos.
        </footer>
      </main>
      <div
        className={`toast ${studio.toast ? "show" : ""}`}
        role="status"
        aria-live="polite"
      >
        {studio.toast}
      </div>
    </div>
  );
}
