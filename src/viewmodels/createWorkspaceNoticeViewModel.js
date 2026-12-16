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

export default function createWorkspaceNoticeViewModel({
  workspace,
  auth,
  exportBackup,
}) {
  const { status, error, loaded, ownerId } = workspace;
  if (!ownerId)
    return {
      failed: false,
      message:
        "Calculadora gratuita. Seus ajustes ficam só nesta aba e são descartados ao recarregar. Entre com Google para guardar orçamentos, filamentos e impressoras.",
      actions:
        auth.status === "ready" && auth.googleEnabled
          ? [{ label: "Entrar para guardar meus dados", href: auth.loginUrl }]
          : [],
    };
  const failed = status === "error";
  const conflict = ["WORKSPACE_CONFLICT", "ACCOUNT_CHANGED"].includes(
    error?.code,
  );
  return {
    failed,
    role: failed ? "alert" : "status",
    message: failed
      ? failures[error?.code] ||
        "Não foi possível acessar os dados da conta. Suas alterações nesta aba foram mantidas; tente novamente."
      : !loaded
        ? "Carregando seus dados…"
        : status === "saved"
          ? "Dados salvos na sua conta."
          : "Salvando dados da conta…",
    actions: [
      ...(loaded && failed
        ? [{ label: "Exportar backup", onClick: exportBackup }]
        : []),
      ...(failed && !conflict
        ? [{ label: "Tentar novamente", onClick: workspace.retry }]
        : []),
      ...(failed && loaded
        ? [{ label: "Recarregar conta", onClick: workspace.reload }]
        : []),
      ...(failed ? [{ label: "Entrar novamente", href: auth.loginUrl }] : []),
      ...(loaded && workspace.hasGuestData && !failed
        ? [
            {
              label: "Importar dados antigos deste navegador",
              onClick: workspace.importGuest,
            },
          ]
        : []),
    ],
  };
}
