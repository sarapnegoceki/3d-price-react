import { lazy, Suspense } from "react";
import Calculator from "./Calculator.jsx";
import useStudio from "./useStudio.js";
import useAuth from "./useAuth.js";
import AccountMenu from "./AccountMenu.jsx";
import useWorkspace from "./useWorkspace.js";
import WorkspaceNotice from "./WorkspaceNotice.jsx";
import logo from "./logo-3d-price-white.png";

const Settings = lazy(() => import("./Settings.jsx"));
const History = lazy(() => import("./History.jsx"));
const navigation = [
  { id: "calculator", icon: "◈", label: "Calculadora" },
  { id: "history", icon: "▤", label: "Orçamentos salvos" },
  { id: "settings", icon: "⚙", label: "Configurações" },
];
export default function App() {
  const auth = useAuth();
  // Remount all calculator state on account changes, including drafts and selections.
  return <StudioApplication key={auth.user?.id || "guest"} auth={auth} />;
}
function StudioApplication({ auth }) {
  const workspace = useWorkspace(auth);
  const studio = useStudio(workspace);
  const account = {
    ...auth,
    signingOut: auth.signingOut || workspace.status === "saving",
    signOut: async () => {
      if (workspace.dirty && !(await workspace.flush())) {
        if (
          !window.confirm(
            "Não foi possível salvar as alterações. Exporte um backup antes de sair para não perdê-las. Sair mesmo assim?",
          )
        )
          return;
      }
      await auth.signOut();
    },
  };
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
          {navigation
            .filter((item) => item.id !== "history" || studio.canSave)
            .map((item) => (
              <button
                key={item.id}
                className={`nav ${studio.page === item.id ? "active" : ""}`}
                aria-current={studio.page === item.id ? "page" : undefined}
                onClick={() => studio.setPage(item.id)}
              >
                {item.icon}{" "}
                <span>
                  {item.id === "settings" && !studio.canSave
                    ? "Ajustes do cálculo"
                    : item.label}
                </span>
                {item.id === "history" && (
                  <span className="count">{studio.settings.quotes.length}</span>
                )}
              </button>
            ))}
        </nav>
        <div className="aside-bottom">
          <div className="dot" />
          <div>
            <strong>{auth.user ? "Dados da conta" : "Modo visitante"}</strong>
            <small>
              {auth.user
                ? workspace.status === "saved"
                  ? "Salvos na sua conta"
                  : "Verifique o salvamento"
                : "Ajustes temporários nesta aba"}
            </small>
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
            <AccountMenu auth={account} />
          </div>
        </header>
        {auth.error && (
          <div className="auth-error" role="alert">
            <span>{auth.error}</span>
            <button onClick={auth.dismissError} aria-label="Fechar aviso">
              ✕
            </button>
          </div>
        )}
        <WorkspaceNotice workspace={workspace} studio={studio} auth={auth} />
        {!workspace.loaded ? null : (
          <Suspense
            fallback={
              <p className="helper" role="status">
                Carregando…
              </p>
            }
          >
            {studio.page === "calculator" ? (
              <Calculator studio={studio} />
            ) : studio.page === "history" && studio.canSave ? (
              <History studio={studio} />
            ) : (
              <Settings studio={studio} />
            )}
          </Suspense>
        )}
        <footer>
          3D Price <span>•</span>{" "}
          {auth.user
            ? "Configurações e orçamentos salvos na sua conta. Faça backups periódicos."
            : "Calculadora gratuita. Entre com Google para guardar seus dados."}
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
