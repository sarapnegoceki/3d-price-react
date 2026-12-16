import AppView from "../views/AppView.jsx";
import useAuthViewModel from "../viewmodels/useAuthViewModel.js";
import useAppViewModel from "../viewmodels/useAppViewModel.js";

export default function App() {
  const auth = useAuthViewModel();
  return <AccountApplication key={auth.user?.id || "guest"} auth={auth} />;
}

function AccountApplication({ auth }) {
  const viewModel = useAppViewModel(auth);
  return <AppView viewModel={viewModel} />;
}
