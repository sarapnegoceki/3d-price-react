export default function HistoryView({ viewModel }) {
  if (!viewModel.canSave) return null;
  const {
    quotes,
    formatMoney: money,
    openQuote,
    deleteQuote,
    exportCsv,
  } = viewModel;
  return (
    <section id="history">
      <div className="page-heading">
        <div>
          <p className="eyebrow">SUAS PEÇAS</p>
          <h1>
            Orçamentos <em>salvos.</em>
          </h1>
          <p className="subtitle">
            Consulte, recupere e duplique orçamentos anteriores da sua conta.
          </p>
        </div>
      </div>
      <div className="panel">
        <div className="panel-head">
          <div>
            <span className="icon-box">▤</span>
            <strong>Histórico</strong>
          </div>
          <button className="text-btn" id="exportCsv" onClick={exportCsv}>
            Exportar CSV ↗
          </button>
        </div>
        <div id="historyList" className="history-list">
          {quotes.length ? (
            quotes.map((q) => (
              <div className="history-item" key={q.id}>
                <div>
                  <b>{q.name}</b>
                  <span>
                    {q.date} · {q.qty} un. · {q.filament} · Custo{" "}
                    {money(q.cost)}
                  </span>
                </div>
                <div className="history-actions">
                  <strong className="history-price">{money(q.sale)}</strong>
                  <button className="small-btn" onClick={() => openQuote(q)}>
                    Abrir
                  </button>
                  <button
                    className="small-btn"
                    onClick={() => openQuote(q, true)}
                  >
                    Duplicar
                  </button>
                  <button
                    className="small-btn"
                    onClick={() => deleteQuote(q.id)}
                  >
                    Excluir
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="empty">
              Você ainda não salvou nenhum orçamento. Calcule uma peça e clique
              em “Salvar orçamento”.
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
