const failures = {
  WORKSPACE_CONFLICT:
    "Os dados foram alterados em outra aba. Exporte um backup das suas alterações antes de recarregar a conta.",
  ACCOUNT_CHANGED:
    "A conta mudou em outra aba. Exporte um backup das suas alterações e recarregue a página para continuar.",
  AUTHENTICATION_REQUIRED:
    "Sua sessão expirou. Exporte um backup das alterações e entre novamente com o Google.",
  INVALID_CSRF_TOKEN:
    "Sua sessão mudou. Exporte um backup das alterações e entre novamente para continuar.",
  WORKSPACE_TOO_LARGE:
    "Os dados ultrapassaram o limite de 5 MB. Exporte um backup e reduza o tamanho da logo ou dos orçamentos.",
  INVALID_WORKSPACE:
    "Algum dado está inválido. Revise as configurações ou importe um backup válido antes de salvar.",
};

export default function WorkspaceNotice({ workspace, studio, auth }) {
  const { status, error, loaded, ownerId } = workspace;
  const failed = status === "error";
  const conflict = ["WORKSPACE_CONFLICT", "ACCOUNT_CHANGED"].includes(
    error?.code,
  );
  if (!ownerId)
    return (
      <div className="workspace-notice">
        <span>
          Calculadora gratuita. Seus ajustes ficam só nesta aba e são
          descartados ao recarregar. Entre com Google para guardar orçamentos,
          filamentos e impressoras.
        </span>
        {auth.status === "ready" && auth.googleEnabled && (
          <div className="workspace-actions">
            <a href={auth.loginUrl}>Entrar para guardar meus dados</a>
          </div>
        )}
      </div>
    );
  return (
    <div
      className={`workspace-notice ${failed ? "has-error" : ""}`}
      role={failed ? "alert" : "status"}
    >
      <span>
        {failed
          ? failures[error?.code] ||
            "Não foi possível acessar os dados da conta. Suas alterações nesta aba foram mantidas; tente novamente."
          : !loaded
            ? "Carregando seus dados…"
            : status === "saved"
              ? "Dados salvos na sua conta."
              : "Salvando dados da conta…"}
      </span>
      <div className="workspace-actions">
        {loaded && failed && (
          <button onClick={studio.exportBackup}>Exportar backup</button>
        )}
        {failed && !conflict && (
          <button onClick={workspace.retry}>Tentar novamente</button>
        )}
        {failed && loaded && ownerId && (
          <button onClick={workspace.reload}>Recarregar conta</button>
        )}
        {failed && ownerId && <a href={auth.loginUrl}>Entrar novamente</a>}
        {ownerId && loaded && workspace.hasGuestData && !failed && (
          <button onClick={workspace.importGuest}>
            Importar dados antigos deste navegador
          </button>
        )}
      </div>
    </div>
  );
}
