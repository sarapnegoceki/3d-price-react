import { money } from "./model.js";

export default function History({ studio }) {
  const { settings, openQuote, deleteQuote, exportCsv } = studio;
  return (
    <section id="history">
      <div className="page-heading">
        <div>
          <p className="eyebrow">SUAS PEÇAS</p>
          <h1>
            Orçamentos <em>salvos.</em>
          </h1>
          <p className="subtitle">
            Consulte, recupere e duplique orçamentos anteriores{" "}
            {studio.workspace.ownerId ? "da sua conta" : "neste dispositivo"}.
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
          {settings.quotes.length ? (
            settings.quotes.map((q) => (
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
