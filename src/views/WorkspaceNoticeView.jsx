export default function WorkspaceNoticeView({ viewModel }) {
  return (
    <div
      className={"workspace-notice " + (viewModel.failed ? "has-error" : "")}
      role={viewModel.role}
    >
      <span>{viewModel.message}</span>
      {viewModel.actions.length > 0 && (
        <div className="workspace-actions">
          {viewModel.actions.map((action) =>
            action.href !== undefined ? (
              <a key={action.label} href={action.href}>
                {action.label}
              </a>
            ) : (
              <button key={action.label} onClick={action.onClick}>
                {action.label}
              </button>
            ),
          )}
        </div>
      )}
    </div>
  );
}
