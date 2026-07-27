(function () {
  const params = new URLSearchParams(window.location.search);
  const page = params.get("page");
  const quickFluid = Number.parseFloat(params.get("quickFluid") || params.get("fluid") || "");

  registerServiceWorker();
  injectHomeShortcutHint();

  if (page === "fluid" || Number.isFinite(quickFluid)) {
    openFluidPage();
  }

  if (Number.isFinite(quickFluid) && quickFluid > 0) {
    window.setTimeout(() => recordFromShortcut(quickFluid), 120);
  }

  function openFluidPage() {
    if (typeof showPage === "function") {
      showPage("fluid");
      return;
    }

    document.querySelectorAll(".tab-button").forEach((button) => {
      button.classList.toggle("is-active", button.dataset.page === "fluid");
    });
    document.querySelectorAll(".page").forEach((section) => {
      section.classList.toggle("is-active", section.id === "fluidPage");
    });
  }

  function recordFromShortcut(amount) {
    const roundedAmount = Math.round(amount);
    const recorded = typeof addQuickFluid === "function"
      ? addQuickFluid(roundedAmount)
      : addFluidRecordFallback(roundedAmount);

    if (!recorded) return;

    showShortcutMessage(`${roundedAmount} ml を記録しました`);
    const cleanUrl = `${window.location.pathname}?page=fluid`;
    window.history.replaceState({}, document.title, cleanUrl);
  }

  function addFluidRecordFallback(amount) {
    if (!Number.isFinite(amount) || amount <= 0) return false;

    const key = "dialysisFluidRecords";
    let records = [];
    try {
      records = JSON.parse(localStorage.getItem(key) || "[]");
      if (!Array.isArray(records)) records = [];
    } catch {
      records = [];
    }

    records.unshift({
      id: createId(),
      date: localToday(),
      amount,
      note: "ホーム画面ショートカット",
      createdAt: new Date().toISOString(),
    });
    localStorage.setItem(key, JSON.stringify(records));
    return true;
  }

  function injectHomeShortcutHint() {
    const fluidPage = document.querySelector("#fluidPage");
    const summary = document.querySelector(".fluid-summary");
    if (!fluidPage || !summary || document.querySelector("#homeShortcutHint")) return;

    const hint = document.createElement("section");
    hint.id = "homeShortcutHint";
    hint.className = "panel home-shortcut-hint";
    hint.innerHTML = `
      <div>
        <h2>ホーム画面からすぐ記録</h2>
        <p class="subtext">Chromeのメニューから「ホーム画面に追加」をすると、次から飲水記録を開きやすくなります。</p>
      </div>
      <div class="shortcut-links" aria-label="飲水量ショートカット">
        <a href="?quickFluid=100">100 ml</a>
        <a href="?quickFluid=150">150 ml</a>
        <a href="?quickFluid=200">200 ml</a>
        <a href="?quickFluid=250">250 ml</a>
        <a href="?quickFluid=300">300 ml</a>
      </div>
    `;
    fluidPage.insertBefore(hint, summary.nextSibling);
  }

  function showShortcutMessage(message) {
    const target = document.querySelector("#quickFluidMessage") || document.querySelector("#sheetSyncStatus");
    if (target) target.textContent = message;
  }

  function registerServiceWorker() {
    if (!("serviceWorker" in navigator)) return;
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    });
  }

  function localToday() {
    const date = new Date();
    return [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0"),
    ].join("-");
  }

  function createId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }
})();
