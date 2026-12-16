import { lazy, Suspense } from "react";
import CalculatorView from "./CalculatorView.jsx";
import AccountMenuView from "./AccountMenuView.jsx";
import WorkspaceNoticeView from "./WorkspaceNoticeView.jsx";
import logo from "../assets/logo-3d-price-white.png";

const SettingsView = lazy(() => import("./SettingsView.jsx"));
const HistoryView = lazy(() => import("./HistoryView.jsx"));

export default function AppView({ viewModel }) {
  return (
    <div className="shell flex min-h-screen max-[750px]:block max-[750px]:pb-15.5">
      <aside className="sidebar">
        <div className="brand">
          <img className="brand-logo" src={logo} alt="3D Price" />
        </div>
        <p className="aside-label">MENU PRINCIPAL</p>
        <nav
          aria-label="Menu principal"
          className="flex flex-col gap-2.25 max-[750px]:flex-row max-[750px]:w-full"
        >
          {viewModel.navigation.map((item) => (
            <button
              key={item.id}
              className={`nav ${item.active ? "active" : ""}`}
              aria-current={item.active ? "page" : undefined}
              onClick={() => viewModel.navigate(item.id)}
            >
              {item.icon} <span>{item.label}</span>
              {item.count !== null && (
                <span className="count">{item.count}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="aside-bottom">
          <div className="dot" />
          <div>
            <strong>{viewModel.sidebarTitle}</strong>
            <small>{viewModel.sidebarStatus}</small>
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
          <div className="top-side">
            <span className="top-version">Calculadora inteligente · v5.1</span>
            <AccountMenuView viewModel={viewModel.account} />
          </div>
        </header>
        {viewModel.authError && (
          <div className="auth-error" role="alert">
            <span>{viewModel.authError}</span>
            <button
              onClick={viewModel.dismissAuthError}
              aria-label="Fechar aviso"
            >
              ✕
            </button>
          </div>
        )}
        <WorkspaceNoticeView viewModel={viewModel.workspaceNotice} />
        {!viewModel.ready ? null : (
          <Suspense
            fallback={
              <p className="helper" role="status">
                Carregando…
              </p>
            }
          >
            {viewModel.page === "calculator" ? (
              <CalculatorView viewModel={viewModel.calculator} />
            ) : viewModel.page === "history" && viewModel.canSave ? (
              <HistoryView viewModel={viewModel.history} />
            ) : (
              <SettingsView viewModel={viewModel.settings} />
            )}
          </Suspense>
        )}
        <footer>
          3D Price <span>•</span> {viewModel.footerText}
        </footer>
      </main>
      <div
        className={`toast ${viewModel.toast ? "show" : ""}`}
        role="status"
        aria-live="polite"
      >
        {viewModel.toast}
      </div>
    </div>
  );
}
