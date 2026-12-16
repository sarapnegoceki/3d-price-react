export default function createAccountViewModel({
  auth,
  workspace,
  confirm = (message) => window.confirm(message),
}) {
  const signingOut = auth.signingOut || workspace.status === "saving";
  return {
    status: auth.status,
    signedIn: Boolean(auth.user),
    googleEnabled: auth.googleEnabled,
    loginUrl: auth.loginUrl,
    name: auth.user?.name,
    email: auth.user?.email,
    avatar: auth.user?.name?.slice(0, 1).toUpperCase(),
    signingOut,
    signOutLabel: signingOut ? "Saindo…" : "Sair",
    retry: auth.retry,
    async signOut() {
      if (workspace.dirty && !(await workspace.flush())) {
        if (
          !confirm(
            "Não foi possível salvar as alterações. Exporte um backup antes de sair para não perdê-las. Sair mesmo assim?",
          )
        )
          return;
      }
      await auth.signOut();
    },
  };
}
