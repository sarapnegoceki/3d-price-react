import useWorkspaceViewModel from "./useWorkspaceViewModel.js";
import useStudioViewModel from "./useStudioViewModel.js";
import createAccountViewModel from "./createAccountViewModel.js";
import createWorkspaceNoticeViewModel from "./createWorkspaceNoticeViewModel.js";

const navigation = [
  { id: "calculator", icon: "◈", label: "Calculadora" },
  { id: "history", icon: "▤", label: "Orçamentos salvos" },
  { id: "settings", icon: "⚙", label: "Configurações" },
];

export default function useAppViewModel(auth) {
  const workspace = useWorkspaceViewModel(auth);
  const studio = useStudioViewModel(workspace);
  return {
    ready: workspace.loaded,
    page: studio.page,
    canSave: studio.canSave,
    navigate: studio.setPage,
    navigation: navigation
      .filter((item) => item.id !== "history" || studio.canSave)
      .map((item) => ({
        ...item,
        label:
          item.id === "settings" && !studio.canSave
            ? "Ajustes do cálculo"
            : item.label,
        active: studio.page === item.id,
        count: item.id === "history" ? workspace.settings.quotes.length : null,
      })),
    sidebarTitle: auth.user ? "Dados da conta" : "Modo visitante",
    sidebarStatus: auth.user
      ? workspace.status === "saved"
        ? "Salvos na sua conta"
        : "Verifique o salvamento"
      : "Ajustes temporários nesta aba",
    footerText: auth.user
      ? "Configurações e orçamentos salvos na sua conta. Faça backups periódicos."
      : "Calculadora gratuita. Entre com Google para guardar seus dados.",
    authError: auth.error,
    dismissAuthError: auth.dismissError,
    account: createAccountViewModel({ auth, workspace }),
    workspaceNotice: createWorkspaceNoticeViewModel({
      workspace,
      auth,
      exportBackup: studio.settings.exportBackup,
    }),
    toast: studio.toast,
    calculator: studio.calculator,
    history: studio.history,
    settings: studio.settings,
  };
}
