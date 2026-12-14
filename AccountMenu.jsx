export default function AccountMenu({ auth }) {
  if (auth.status === "loading")
    return (
      <span className="account-status" role="status">
        Carregando conta…
      </span>
    );
  if (auth.status === "unavailable")
    return (
      <div className="account-menu">
        <span className="account-status">Login indisponível</span>
        <button className="account-retry" onClick={auth.retry}>
          Tentar novamente
        </button>
      </div>
    );
  if (!auth.user)
    return auth.googleEnabled ? (
      <a className="google-signin" href={auth.loginUrl}>
        Entrar com Google
      </a>
    ) : (
      <span className="account-status">Login em breve</span>
    );
  return (
    <div className="account-menu">
      <span className="account-avatar" aria-hidden="true">
        {auth.user.name.slice(0, 1).toUpperCase()}
      </span>
      <div className="account-details" title={auth.user.email}>
        <strong>{auth.user.name}</strong>
        <span>
          {auth.user.plan === "free" ? "Plano gratuito" : "Minha conta"}
        </span>
      </div>
      <button
        className="account-signout"
        onClick={auth.signOut}
        disabled={auth.signingOut}
      >
        {auth.signingOut ? "Saindo…" : "Sair"}
      </button>
    </div>
  );
}
