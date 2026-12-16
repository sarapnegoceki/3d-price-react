import { money } from "../../shared/calculator.js";
const safe = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );

export function renderPrintQuote(popup, d) {
  const logo =
    d.companyLogo && /^data:image\/(png|jpeg|webp);base64,/.test(d.companyLogo)
      ? `<img alt="Logo da empresa" src="${d.companyLogo}">`
      : "";
  const now = new Date().toLocaleDateString("pt-BR");
  const expiry = new Date();
  expiry.setDate(expiry.getDate() + d.quoteValidity);
  const expiration = expiry.toLocaleDateString("pt-BR");
  const rows = d.items
    .map(
      (i) =>
        `<tr><td>${safe(i.name)}</td><td class="numeric">${i.qty}</td><td class="numeric">${money(i.unit)}</td><td class="numeric">${money(i.sale)}</td></tr>`,
    )
    .join("");
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Orçamento - ${safe(d.piece)}</title><style>
 @page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0;font:15px Arial,Helvetica,sans-serif;color:#30251f;background:#eee}.paper{width:210mm;min-height:297mm;margin:0 auto;background:white;position:relative;padding-bottom:38mm}.header{background:#241d19;border-bottom:5px solid #f6781d;min-height:53mm;padding:15mm 16mm;display:flex;gap:10mm;align-items:center;color:white}.header img{max-width:42mm;max-height:31mm;object-fit:contain;background:white;border-radius:6px;padding:5px}.company{font-size:24px;font-weight:700;word-break:break-word}.subtitle{color:#ffb581;font-weight:bold;margin-top:6px;letter-spacing:.13em;font-size:13px}main{padding:14mm 16mm}h1{font-size:23px;margin:0 0 7px}.date{color:#78675c;font-size:12px}.section{margin-top:26mm;font-size:12px;font-weight:700;letter-spacing:.08em;color:#d46218}.piece{font-size:21px;font-weight:700;margin:5mm 0 15mm;overflow-wrap:anywhere}.items-table{width:100%;border-collapse:collapse;margin-top:16mm;font-size:13px;table-layout:fixed}.items-table th{background:#ffecdc;color:#6d4732;text-align:left;padding:12px 7px;font-size:11px}.items-table td{padding:13px 7px;border-bottom:1px solid #eadfd6;overflow-wrap:anywhere}.items-table th:first-child{width:42%}.items-table .numeric{text-align:right}.headings,.values{display:grid;grid-template-columns:28% 35% 37%;align-items:center;gap:0;padding:4mm 5mm}.headings{background:#ffecdc;color:#6d4732;font-size:11px;font-weight:700;border-radius:5px}.values{padding-top:6mm;padding-bottom:8mm;font-size:16px;border-bottom:1px solid #e6d8cf}.right{text-align:right}.total{margin-top:15mm;background:#f6781d;color:white;padding:7mm 9mm;border-radius:8px}.total-label{font-size:13px;font-weight:bold}.total-value{font-size:32px;font-weight:700;margin-top:3mm}footer{position:absolute;bottom:18mm;left:16mm;right:16mm;border-top:1px solid #ebcab5;padding-top:4mm;font-size:12px;color:#8a7467}.tip{background:#fff7ec;color:#493526;text-align:center;padding:11px;font-size:13px}.tip button{background:#f6781d;color:#fff;border:0;border-radius:6px;padding:8px 18px;cursor:pointer;font-weight:bold}@media print{body{background:white}.paper{margin:0}.tip{display:none}}@media screen and (max-width:820px){.paper{width:100%;min-height:100vh}.header{padding:22px;min-height:140px}main{padding:24px}.section{margin-top:45px}.piece{margin-bottom:40px}footer{bottom:20px;left:24px;right:24px}}
 </style></head><body><div class="tip">Para obter o PDF: clique em <b>Imprimir / salvar PDF</b> e selecione <b>Salvar como PDF</b> como destino. <button id="printQuote">Imprimir / salvar PDF</button></div><div class="paper"><div class="header">${logo}<div><div class="company">${safe(d.companyName)}</div><div class="subtitle">ORÇAMENTO</div></div></div><main><h1>Orçamento de impressão 3D</h1><div class="date">Emissão: ${safe(now)} · Validade: ${safe(expiration)} · Nº ${safe(d.quoteNumber)}</div>${d.clientName ? `<p><b>Cliente:</b> ${safe(d.clientName)}</p>` : ""}${d.clientContact ? `<p><b>Contato:</b> ${safe(d.clientContact)}</p>` : ""}<table class="items-table"><thead><tr><th>PEÇA</th><th class="numeric">QTD.</th><th class="numeric">UNITÁRIO</th><th class="numeric">SUBTOTAL</th></tr></thead><tbody>${rows}</tbody></table>${d.discount ? `<div style="margin-top:20px;text-align:right">Subtotal: ${money(d.sale)} · Desconto: ${money(d.discount)}</div>` : ""}<div class="total"><div class="total-label">VALOR TOTAL DO ORÇAMENTO</div><div class="total-value">${money(d.finalSale)}</div></div>${d.deliveryDays ? `<p><b>Prazo estimado:</b> ${d.deliveryDays} dias</p>` : ""}${d.notes ? `<p style="overflow-wrap:anywhere"><b>Observações:</b> ${safe(d.notes)}</p>` : ""}</main><footer>${safe(d.companyName)} ${d.companyPhone ? `· ${safe(d.companyPhone)}` : ""} ${d.companyContact ? `· ${safe(d.companyContact)}` : ""}</footer></div></body></html>`;
  popup.document.open();
  popup.document.write(html);
  popup.document.close();
  // A listener works with the backend's CSP, which blocks inline onclick code.
  popup.document
    .getElementById("printQuote")
    .addEventListener("click", () => popup.print());
}
