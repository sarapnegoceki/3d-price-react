// Called inside the click handler: open before awaiting the lazy renderer.
export async function openQuoteDocument(data) {
  const popup = window.open("", "_blank");
  if (!popup) throw new Error("POPUP_BLOCKED");
  popup.opener = null;
  try {
    const { renderPrintQuote } = await import("./quoteDocument.js");
    if (popup.closed) return false;
    renderPrintQuote(popup, data);
    return true;
  } catch (error) {
    popup.close();
    throw error;
  }
}
