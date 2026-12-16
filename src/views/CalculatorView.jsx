import PrinterPickerView from "./PrinterPickerView.jsx";

export default function CalculatorView({ viewModel }) {
  const {
    canSave,
    filaments,
    printerPicker,
    formatMoney: money,
    quoteItemsTotal,
    breakdownEntries,
    result,
    fieldProps,
    presetProps,
    quoteItems,
    editingIndex,
    addItem,
    editItem,
    removeItem,
    clearItems,
    saveQuote,
    printQuote,
    copySummary,
  } = viewModel;
  return (
    <section id="calculator" className="page active">
      <div className="page-heading">
        <div>
          <p className="eyebrow">PRECIFICAÇÃO SEM COMPLICAÇÃO</p>
          <h1>
            Quanto custa <em>criar?</em>
          </h1>
          <p className="subtitle">
            Transforme tempo e material em um preço de venda justo.
          </p>
        </div>
        <div className="heading-decoration">✳</div>
      </div>
      <div className="metrics grid grid-cols-3 gap-3.75 mb-5 max-[750px]:grid-cols-2 max-[750px]:gap-2.25">
        <div className="metric">
          <small>FILAMENTO ATIVO</small>
          <b id="activeFilament">{result.fil.name}</b>
          <span id="activeKg">{`${money(result.fil.price)} / kg`}</span>
        </div>
        <div className="metric">
          <small>IMPRESSORA</small>
          <b id="activePrinter">{result.pr.name}</b>
          <span id="activeWatts">{`${result.pr.watts} W no cálculo`}</span>
        </div>
        <div className="metric">
          <small>MARKUP PADRÃO</small>
          <b id="activeMarkup">{`${result.markup.toLocaleString("pt-BR")}%`}</b>
          <span>Aplicado sobre os custos</span>
        </div>
      </div>
      <div className="work-grid grid gap-5">
        <div className="flex min-w-0 flex-col gap-5">
          <div className="panel">
            <div className="panel-head">
              <div>
                <span className="icon-box">01</span>
                <strong>Detalhes da impressão</strong>
              </div>
              <span className="tag">PREENCHA AQUI</span>
            </div>
            <div className="form-grid">
              <label className="full">
                Nome da peça
                <input
                  id="pieceName"
                  placeholder="Ex.: São Francisco chibi"
                  maxLength="100"
                  {...fieldProps("pieceName")}
                />
              </label>
              <label>
                Canal de venda
                <select id="channel" {...fieldProps("channel")}>
                  <option value="direct">Venda direta</option>
                  <option value="ml">Mercado Livre</option>
                  <option value="shopee">Shopee</option>
                </select>
              </label>
              <label>
                Filamento
                {canSave ? (
                  <select id="filament" {...fieldProps("filament")}>
                    {filaments.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    id="filamentName"
                    maxLength="100"
                    {...presetProps("filament", "name")}
                  />
                )}
              </label>
              {!canSave && (
                <label className="full">
                  Preço do filamento por kg (R$)
                  <input
                    id="filamentPrice"
                    type="number"
                    min="0"
                    step="0.01"
                    {...presetProps("filament", "price")}
                  />
                </label>
              )}
              <PrinterPickerView viewModel={printerPicker} />
              <label>
                Gasto de filamento{" "}
                <small>(gramas por unidade informadas pelo fatiador)</small>
                <div className="with-unit">
                  <input
                    id="grams"
                    type="number"
                    min="0"
                    step="0.1"
                    {...fieldProps("grams")}
                  />
                  <span>g</span>
                </div>
              </label>
              <label>
                Tempo de impressão <small>(HH:MM — horas e minutos)</small>
                <div className="with-unit">
                  <input
                    id="hours"
                    type="text"
                    inputMode="numeric"
                    maxLength="7"
                    placeholder="03:30"
                    aria-label="Tempo de impressão em horas e minutos"
                    {...fieldProps("hours")}
                  />
                  <span>h:min</span>
                </div>
              </label>
              <label>
                Perdas / suportes <small>(gramas adicionais por peça)</small>
                <div className="with-unit">
                  <input
                    id="waste"
                    type="number"
                    min="0"
                    step="0.1"
                    {...fieldProps("waste")}
                  />
                  <span>g</span>
                </div>
              </label>
              <label>
                Quantidade de peças
                <div className="with-unit">
                  <input
                    id="quantity"
                    type="number"
                    min="1"
                    step="1"
                    {...fieldProps("quantity")}
                  />
                  <span>un.</span>
                </div>
              </label>
            </div>
          </div>
          <div className="panel">
            <div className="panel-head">
              <div>
                <span className="icon-box">02</span>
                <strong>Acabamento e extras</strong>
              </div>
              <span className="tag">OPCIONAL</span>
            </div>
            <p className="helper">
              Valores por peça. Ajuste quando houver pintura, embalagem ou
              outras despesas.
            </p>
            <div className="form-grid">
              <label>
                Materiais de acabamento (R$)
                <input
                  id="finishing"
                  type="number"
                  min="0"
                  step="0.01"
                  {...fieldProps("finishing")}
                />
              </label>
              <label>
                Tempo de mão de obra <small>(min)</small>
                <input
                  id="laborMinutes"
                  type="number"
                  min="0"
                  step="1"
                  {...fieldProps("laborMinutes")}
                />
              </label>
              <label>
                Embalagem (R$)
                <input
                  id="packaging"
                  type="number"
                  min="0"
                  step="0.01"
                  {...fieldProps("packaging")}
                />
              </label>
              <label>
                Outras despesas (R$)
                <input
                  id="extra"
                  type="number"
                  min="0"
                  step="0.01"
                  {...fieldProps("extra")}
                />
              </label>
            </div>
          </div>
          <div className="panel">
            <div className="panel-head">
              <div>
                <span className="icon-box">03</span>
                <strong>Dados do orçamento</strong>
              </div>
              <span className="tag">CLIENTE</span>
            </div>
            <div className="form-grid">
              <label>
                Nome do cliente
                <input
                  id="clientName"
                  maxLength="100"
                  placeholder="Ex.: Maria Silva"
                  {...fieldProps("clientName")}
                />
              </label>
              <label>
                Contato do cliente (opcional)
                <input
                  id="clientContact"
                  maxLength="100"
                  placeholder="Telefone ou e-mail"
                  {...fieldProps("clientContact")}
                />
              </label>
              <label>
                Desconto no orçamento (R$)
                <input
                  id="quoteDiscount"
                  type="number"
                  min="0"
                  step="0.01"
                  {...fieldProps("quoteDiscount")}
                />
              </label>
              <label>
                Prazo de entrega (dias)
                <input
                  id="deliveryDays"
                  type="number"
                  min="0"
                  max="365"
                  step="1"
                  {...fieldProps("deliveryDays")}
                />
              </label>
              <label className="full">
                Observações para o cliente
                <textarea
                  id="quoteNotes"
                  rows="3"
                  maxLength="500"
                  placeholder="Ex.: Cores e detalhes combinados previamente"
                  {...fieldProps("quoteNotes")}
                ></textarea>
              </label>
            </div>
          </div>
          <div className="panel quote-cart">
            <div className="panel-head">
              <div>
                <span className="icon-box">04</span>
                <strong>Peças do orçamento</strong>
              </div>
              <span className="tag">MULTI-ITEM</span>
            </div>
            <p className="helper">
              Calcule uma peça, clique em “Adicionar ao orçamento”, altere os
              dados para outra peça e adicione novamente. O PDF incluirá somente
              os itens adicionados. Você poderá editar cada item.
            </p>
            <button id="addQuoteItem" onClick={addItem} className="primary">
              {editingIndex >= 0
                ? "✓ Atualizar peça no orçamento"
                : "＋ Adicionar peça ao orçamento"}
            </button>
            <div id="quoteItems" className="quote-items">
              {quoteItems.length ? (
                quoteItems.map((item, index) => (
                  <div className="quote-item" key={index}>
                    <div>
                      <b>{item.name}</b>
                      <small>
                        {item.qty} un. × {money(item.unit)}
                      </small>
                    </div>
                    <strong>{money(item.sale)}</strong>
                    <div className="item-actions">
                      <button type="button" onClick={() => editItem(index)}>
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => removeItem(index)}
                        aria-label={`Remover ${item.name}`}
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="empty-cart">
                  Nenhuma peça adicionada. Você também pode gerar o PDF só da
                  peça atual.
                </div>
              )}
            </div>
            <div className="quote-cart-total">
              <span>Total dos itens adicionados</span>
              <strong id="quoteItemsTotal">{money(quoteItemsTotal)}</strong>
            </div>
            <button
              id="clearQuoteItems"
              onClick={clearItems}
              className="outline"
              type="button"
            >
              Limpar lista
            </button>
          </div>
        </div>
        <div className="right-stack">
          <div className="result">
            <div className="result-kicker">✦ SEU PREÇO SUGERIDO</div>
            <div className="big-price" id="salePrice">
              {money(result.sale)}
            </div>
            <div
              className="per-piece"
              id="unitPrice"
            >{`${money(result.unit)} por peça · ${result.qty} un.`}</div>
            <div className="result-divider"></div>
            <div className="result-row">
              <span>Custo total</span>
              <strong id="totalCost">{money(result.cost)}</strong>
            </div>
            <div className="result-row">
              <span>Lucro bruto estimado</span>
              <strong id="profit">{money(result.profit)}</strong>
            </div>
            <div className="result-row">
              <span>Taxas do canal</span>
              <strong id="fees">{money(result.fees)}</strong>
            </div>
            <div className="result-row">
              <span>Markup sobre custo</span>
              <strong id="markupShown">{`${result.markup.toLocaleString("pt-BR")}%`}</strong>
            </div>
            <div className="result-actions">
              {canSave && (
                <button id="saveQuote" onClick={saveQuote} className="primary">
                  ＋ Salvar orçamento
                </button>
              )}
              <button
                id="pdfQuote"
                onClick={printQuote}
                className="primary pdf-btn"
              >
                ▣ Gerar orçamento em PDF
              </button>
              <button
                id="copyQuote"
                onClick={copySummary}
                className="secondary"
              >
                ⧉ Copiar resumo
              </button>
            </div>
            <p className="result-note">
              Valores estimados. Taxas configuráveis do canal incluídas;
              impostos, frete e despesas não cadastradas não são calculados.
            </p>
          </div>
          <div className="panel breakdown">
            <div className="panel-head">
              <div>
                <span className="icon-box">03</span>
                <strong>Composição do custo</strong>
              </div>
            </div>
            <div id="costRows">
              {breakdownEntries.map(([label, value]) => (
                <div className="cost-row" key={label}>
                  <span>{label}</span>
                  <b>{money(value)}</b>
                </div>
              ))}
            </div>
            <div className="cost-total">
              <span>TOTAL DE CUSTOS</span>
              <strong id="costTotalAgain">{money(result.cost)}</strong>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
