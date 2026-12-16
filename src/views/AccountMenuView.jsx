export default function AccountMenuView({ viewModel }) {
  if (viewModel.status === "loading")
    return (
      <span className="account-status" role="status">
        Carregando conta…
      </span>
    );
  if (viewModel.status === "unavailable")
    return (
      <div className="account-menu">
        <span className="account-status">Login indisponível</span>
        <button className="account-retry" onClick={viewModel.retry}>
          Tentar novamente
        </button>
      </div>
    );
  if (!viewModel.signedIn)
    return viewModel.googleEnabled ? (
      <a className="google-signin" href={viewModel.loginUrl}>
        Entrar com Google
      </a>
    ) : (
      <span className="account-status">Login em breve</span>
    );
  return (
    <div className="account-menu">
      <span className="account-avatar" aria-hidden="true">
        {viewModel.avatar}
      </span>
      <div className="account-details" title={viewModel.email}>
        <strong>{viewModel.name}</strong>
        <span>Conta gratuita</span>
      </div>
      <button
        className="account-signout"
        onClick={viewModel.signOut}
        disabled={viewModel.signingOut}
      >
        {viewModel.signOutLabel}
      </button>
    </div>
  );
}
