const storageKey = "dialysisWeightRecords";
const draftKey = "dialysisWeightDraft";
const maxRemovalKey = "dialysisMaxRemoval";
const nextDateKey = "dialysisNextDate";
const fluidStorageKey = "dialysisFluidRecords";
const fluidResetAtKey = "dialysisFluidResetAt";

const form = document.querySelector("#recordForm");
const dateInput = document.querySelector("#date");
const dryWeightInput = document.querySelector("#dryWeight");
const maxRemovalInput = document.querySelector("#maxRemoval");
const preWeightInput = document.querySelector("#preWeight");
const postWeightInput = document.querySelector("#postWeight");
const noteInput = document.querySelector("#note");
const previewGain = document.querySelector("#previewGain");
const previewOverLimit = document.querySelector("#previewOverLimit");
const latestGain = document.querySelector("#latestGain");
const latestRemoval = document.querySelector("#latestRemoval");
const latestOverLimit = document.querySelector("#latestOverLimit");
const nextDateInput = document.querySelector("#nextDate");
const planLimit = document.querySelector("#planLimit");
const planAllowance = document.querySelector("#planAllowance");
const planPerDay = document.querySelector("#planPerDay");
const recordsBody = document.querySelector("#recordsBody");
const emptyState = document.querySelector("#emptyState");
const chart = document.querySelector("#chart");
const clearAllButton = document.querySelector("#clearAll");
const exportCsvButton = document.querySelector("#exportCsv");
const importCsvButton = document.querySelector("#importCsv");
const importCsvFile = document.querySelector("#importCsvFile");
const sendToMuseButton = document.querySelector("#sendToMuse");
const statusMessage = document.querySelector("#statusMessage");
const draftStatus = document.querySelector("#draftStatus");

const tabButtons = document.querySelectorAll(".tab-button");
const pages = document.querySelectorAll(".page");
const fluidForm = document.querySelector("#fluidForm");
const fluidDateInput = document.querySelector("#fluidDate");
const fluidAmountInput = document.querySelector("#fluidAmount");
const fluidNoteInput = document.querySelector("#fluidNote");
const todayFluidTotal = document.querySelector("#todayFluidTotal");
const fluidAverage = document.querySelector("#fluidAverage");
const latestFluid = document.querySelector("#latestFluid");
const fluidRecordsBody = document.querySelector("#fluidRecordsBody");
const fluidEmptyState = document.querySelector("#fluidEmptyState");
const clearFluidAllButton = document.querySelector("#clearFluidAll");

let records = loadRecords();
let fluidRecords = loadFluidRecords();
let editingId = null;
const saveRecordButton = document.querySelector("#saveRecord");

setInitialFormValues();
fluidDateInput.value = today();
render();
renderFluid();
updatePreview();
updateDraftStatus();

tabButtons.forEach((button) => {
  button.addEventListener("click", () => showPage(button.dataset.page));
});

form.addEventListener("input", () => {
  updatePreview();
  if (!editingId) saveDraft();
});

nextDateInput.addEventListener("input", () => {
  localStorage.setItem(nextDateKey, nextDateInput.value);
  renderPlan();
});

form.addEventListener("submit", (event) => {
  event.preventDefault();

  const record = formRecord();
  if (!isValidRecord(record)) {
    alert("透析後の体重まで入力してから保存してください。透析前だけの状態は下書きとして自動保存されています。");
    if (!editingId) saveDraft();
    return;
  }

  const suspicious = [
    ["ドライウェイト", record.dryWeight],
    ["透析前の体重", record.preWeight],
    ["透析後の体重", record.postWeight],
  ].filter(([, value]) => value < 30 || value > 200);
  if (suspicious.length || Math.abs(record.preWeight - record.postWeight) > 10) {
    const detail = suspicious
      .map(([label, value]) => `${label} ${value}kg（${(value / 10).toFixed(1)}kgの間違いではありませんか）`)
      .join("\n");
    if (!confirm(`入力値が通常の範囲から外れています。\n${detail}\nこのまま保存しますか？`)) return;
  }

  if (!editingId) {
    const sameDay = records.find((candidate) => candidate.date === record.date);
    if (sameDay) {
      if (!confirm(`${record.date} の記録は既にあります。上書きしますか？`)) return;
      editingId = sameDay.id;
    }
  }

  localStorage.setItem(maxRemovalKey, record.maxRemoval.toFixed(1));
  const wasEditing = Boolean(editingId);
  if (editingId) {
    record.id = editingId;
    records = records.map((candidate) => (candidate.id === editingId ? record : candidate));
    editingId = null;
    saveRecordButton.textContent = "保存";
  } else {
    records = [record, ...records];
    resetFluidCounter();
  }
  records = records.sort((a, b) => b.date.localeCompare(a.date));
  saveRecords();
  if (wasEditing) {
    resetFormForNextEntry();
    restoreDraft();
    updateDraftStatus();
  } else {
    clearDraft();
    resetFormForNextEntry();
  }
  render();
  updatePreview();
});

fluidForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const record = {
    id: createId(),
    date: fluidDateInput.value,
    amount: toNumber(fluidAmountInput.value),
    note: fluidNoteInput.value.trim(),
    createdAt: new Date().toISOString(),
  };

  if (!record.date || !Number.isFinite(record.amount) || record.amount <= 0) {
    alert("飲水量をmlで入力してください。");
    return;
  }

  fluidRecords = [record, ...fluidRecords].sort((a, b) => b.date.localeCompare(a.date));
  saveFluidRecords();
  fluidForm.reset();
  fluidDateInput.value = today();
  renderFluid();
});

recordsBody.addEventListener("click", (event) => {
  const editButton = event.target.closest("[data-edit-id]");
  if (editButton) {
    const record = records.find((candidate) => candidate.id === editButton.dataset.editId);
    if (!record) return;
    editingId = record.id;
    dateInput.value = record.date;
    dryWeightInput.value = record.dryWeight;
    maxRemovalInput.value = getMaxRemoval(record);
    preWeightInput.value = record.preWeight;
    postWeightInput.value = record.postWeight;
    noteInput.value = record.note || "";
    saveRecordButton.textContent = "修正を保存";
    updatePreview();
    form.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }

  const button = event.target.closest("[data-delete-id]");
  if (!button) return;

  records = records.filter((record) => record.id !== button.dataset.deleteId);
  saveRecords();
  render();
  fillLastDryWeight();
});

fluidRecordsBody.addEventListener("click", (event) => {
  const button = event.target.closest("[data-fluid-delete-id]");
  if (!button) return;

  fluidRecords = fluidRecords.filter((record) => record.id !== button.dataset.fluidDeleteId);
  saveFluidRecords();
  renderFluid();
});

clearAllButton.addEventListener("click", () => {
  if (!records.length) return;
  if (!confirm("すべての記録を削除しますか？")) return;

  records = [];
  saveRecords();
  render();
  fillLastDryWeight();
  updatePreview();
});

clearFluidAllButton.addEventListener("click", () => {
  if (!fluidRecords.length) return;
  if (!confirm("すべての飲水記録を削除しますか？")) return;

  fluidRecords = [];
  saveFluidRecords();
  renderFluid();
});

exportCsvButton.addEventListener("click", () => {
  if (!records.length && !fluidRecords.length) {
    alert("書き出す記録がありません。");
    return;
  }

  const weightRows = [
    ["体重記録"],
    ["日付", "ドライウェイトkg", "除水上限kg", "透析前kg", "透析後kg", "体重増加量kg", "上限オーバーkg", "メモ"],
    ...records.map((record) => [
      record.date,
      record.dryWeight,
      getMaxRemoval(record),
      record.preWeight,
      record.postWeight,
      formatOptionalNumber(calcGain(record)),
      calcOverLimit(record),
      record.note,
    ]),
  ];
  const fluidRows = [
    [],
    ["飲水記録"],
    ["日付", "量ml", "メモ"],
    ...fluidRecords.map((record) => [record.date, record.amount, record.note]),
  ];
  const csv = [...weightRows, ...fluidRows].map((row) => row.map(csvCell).join(",")).join("\n");
  const blob = new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `dialysis-log-${today()}.csv`;
  link.click();
  URL.revokeObjectURL(url);
});


importCsvButton.addEventListener("click", () => {
  importCsvFile.click();
});

importCsvFile.addEventListener("change", async () => {
  const file = importCsvFile.files[0];
  importCsvFile.value = "";
  if (!file) return;
  const text = await file.text();
  const parsed = parseDialysisCsv(text);
  if (!parsed.records.length && !parsed.fluidRecords.length) {
    alert("このCSVから記録を読み取れませんでした。");
    return;
  }
  const existingKeys = new Set(records.map((r) => `${r.date}|${r.preWeight}|${r.postWeight}`));
  let added = 0;
  parsed.records.forEach((record) => {
    const key = `${record.date}|${record.preWeight}|${record.postWeight}`;
    if (existingKeys.has(key)) return;
    existingKeys.add(key);
    records.push(record);
    added += 1;
  });
  records.sort((a, b) => b.date.localeCompare(a.date));
  const fluidKeys = new Set(fluidRecords.map((r) => `${r.date}|${r.amount}|${r.note || ""}`));
  let fluidAdded = 0;
  parsed.fluidRecords.forEach((record) => {
    const key = `${record.date}|${record.amount}|${record.note || ""}`;
    if (fluidKeys.has(key)) return;
    fluidKeys.add(key);
    fluidRecords.push(record);
    fluidAdded += 1;
  });
  fluidRecords.sort((a, b) => b.date.localeCompare(a.date));
  saveRecords();
  saveFluidRecords();
  render();
  renderFluid();
  alert(`戻しました。体重記録${added}件、飲水記録${fluidAdded}件を追加しました。`);
});

function parseDialysisCsv(text) {
  const rows = parseCsvRows(text.replace(/^\ufeff/, ""));
  const result = { records: [], fluidRecords: [] };
  let section = "";
  rows.forEach((row) => {
    if (!row.length || row.every((cell) => cell === "")) return;
    if (row[0] === "体重記録") { section = "weight"; return; }
    if (row[0] === "飲水記録") { section = "fluid"; return; }
    if (row[0] === "日付") return;
    if (section === "weight" && /^\d{4}-\d{2}-\d{2}$/.test(row[0])) {
      const record = {
        id: `import-${row[0]}-${row[3]}-${row[4]}`,
        date: row[0],
        dryWeight: Number(row[1]),
        maxRemoval: Number(row[2]),
        preWeight: Number(row[3]),
        postWeight: Number(row[4]),
        note: row[7] || "",
      };
      if ([record.dryWeight, record.maxRemoval, record.preWeight, record.postWeight].every((v) => Number.isFinite(v) && v > 0)) {
        result.records.push(record);
      }
    } else if (section === "fluid" && /^\d{4}-\d{2}-\d{2}$/.test(row[0])) {
      const amount = Number(row[1]);
      if (Number.isFinite(amount) && amount > 0) {
        result.fluidRecords.push({ id: `import-fluid-${row[0]}-${row[1]}-${result.fluidRecords.length}`, date: row[0], amount, note: row[2] || "" });
      }
    }
  });
  return result;
}

function parseCsvRows(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { cell += '"'; i += 1; } else { inQuotes = false; }
      } else { cell += ch; }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell); cell = "";
    } else if (ch === "\n") {
      row.push(cell); rows.push(row); row = []; cell = "";
    } else if (ch !== "\r") {
      cell += ch;
    }
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

sendToMuseButton.addEventListener("click", () => {
  if (!records.length && !fluidRecords.length) {
    alert("送る記録がありません。");
    return;
  }

  const lines = ["【透析体重メモ】"];
  records.slice(0, 5).forEach((record) => {
    const gain = calcGain(record);
    const over = calcOverLimit(record);
    lines.push(
      `${formatShortDate(record.date)} DW${roundOne(record.dryWeight).toFixed(1)} 前${roundOne(record.preWeight).toFixed(1)} 後${roundOne(record.postWeight).toFixed(1)}` +
        (Number.isFinite(gain) ? ` 増加${gain.toFixed(1)}` : "") +
        (over > 0 ? ` 上限超過${over.toFixed(1)}` : "") +
        (record.note ? ` ${record.note}` : ""),
    );
  });

  const todayFluid = fluidRecords
    .filter((record) => record.date === today())
    .reduce((sum, record) => sum + (Number.isFinite(record.amount) ? record.amount : 0), 0);
  lines.push(`今日の飲水 ${formatMl(todayFluid)}`);
  lines.push(`次回まで増やせる残り ${planAllowance.textContent}（1日あたり ${planPerDay.textContent}）`);

  const subject = encodeURIComponent(`透析体重メモ ${today()}`);
  const body = encodeURIComponent(lines.join("\n"));
  window.location.href = `mailto:inaken@muse.ai?subject=${subject}&body=${body}`;
});

function showPage(pageName) {
  tabButtons.forEach((button) => button.classList.toggle("is-active", button.dataset.page === pageName));
  pages.forEach((page) => page.classList.toggle("is-active", page.id === `${pageName}Page`));
}

function setInitialFormValues() {
  dateInput.value = today();
  maxRemovalInput.value = localStorage.getItem(maxRemovalKey) || "3.3";
  const savedNextDate = localStorage.getItem(nextDateKey) || "";
  nextDateInput.value = savedNextDate > today() ? savedNextDate : nextDialysisDate();
  fillLastDryWeight();
  restoreDraft();
}

function resetFormForNextEntry() {
  form.reset();
  dateInput.value = today();
  maxRemovalInput.value = localStorage.getItem(maxRemovalKey) || "3.3";
  fillLastDryWeight();
  updateDraftStatus();
}

function formRecord() {
  return {
    id: createId(),
    date: dateInput.value,
    dryWeight: toNumber(dryWeightInput.value),
    maxRemoval: toNumber(maxRemovalInput.value),
    preWeight: toNumber(preWeightInput.value),
    postWeight: toNumber(postWeightInput.value),
    note: noteInput.value.trim(),
  };
}

function draftValues() {
  return {
    date: dateInput.value,
    dryWeight: dryWeightInput.value,
    maxRemoval: maxRemovalInput.value,
    preWeight: preWeightInput.value,
    postWeight: postWeightInput.value,
    note: noteInput.value,
    savedAt: new Date().toISOString(),
  };
}

function saveDraft() {
  const draft = draftValues();
  const hasInput = [draft.dryWeight, draft.maxRemoval, draft.preWeight, draft.postWeight, draft.note].some((value) => String(value).trim());
  if (!hasInput) {
    clearDraft();
    return;
  }

  localStorage.setItem(draftKey, JSON.stringify(draft));
  updateDraftStatus();
}

function restoreDraft() {
  try {
    const draft = JSON.parse(localStorage.getItem(draftKey) || "null");
    if (!draft) return;

    dateInput.value = draft.date || today();
    dryWeightInput.value = draft.dryWeight || dryWeightInput.value;
    maxRemovalInput.value = draft.maxRemoval || maxRemovalInput.value;
    preWeightInput.value = draft.preWeight || "";
    postWeightInput.value = draft.postWeight || "";
    noteInput.value = draft.note || "";
  } catch {
    localStorage.removeItem(draftKey);
  }
}

function clearDraft() {
  localStorage.removeItem(draftKey);
  updateDraftStatus();
}

function updateDraftStatus() {
  const draft = loadDraft();
  if (!draft) {
    draftStatus.textContent = "下書きなし";
    draftStatus.classList.remove("is-saved");
    return;
  }

  draftStatus.textContent = "下書き保存済み";
  draftStatus.classList.add("is-saved");
}

function loadDraft() {
  try {
    return JSON.parse(localStorage.getItem(draftKey) || "null");
  } catch {
    return null;
  }
}

function render() {
  emptyState.classList.toggle("is-visible", records.length === 0);
  recordsBody.innerHTML = records.map(renderRow).join("");

  const latest = records[0];
  latestGain.textContent = latest ? formatOptionalKg(calcGain(latest)) : "-- kg";
  latestRemoval.textContent = latest ? formatKg(calcRemoval(latest)) : "-- kg";
  latestOverLimit.textContent = latest ? formatKg(calcOverLimit(latest)) : "-- kg";

  updateStatus(latest);
  renderChart();
  renderPlan();
}

function renderRow(record) {
  const noteTitle = record.note ? ` title="${escapeHtml(record.note)}"` : "";
  return `
    <tr${noteTitle}>
      <td>${escapeHtml(formatShortDate(record.date))}</td>
      <td>${roundOne(record.dryWeight).toFixed(1)}</td>
      <td>${roundOne(record.preWeight).toFixed(1)}</td>
      <td>${roundOne(record.postWeight).toFixed(1)}</td>
      <td>${Number.isFinite(calcGain(record)) ? calcGain(record).toFixed(1) : "--"}</td>
      <td>${calcOverLimit(record).toFixed(1)}</td>
      <td><button class="delete" type="button" data-edit-id="${record.id}">修正</button> <button class="delete" type="button" data-delete-id="${record.id}">削除</button></td>
    </tr>
  `;
}

function renderFluid() {
  fluidEmptyState.classList.toggle("is-visible", fluidRecords.length === 0);
  fluidRecordsBody.innerHTML = fluidRecords
    .map((record) => `
      <tr>
        <td>${escapeHtml(record.date)}</td>
        <td>${formatMl(record.amount)}</td>
        <td>${escapeHtml(record.note || "")}</td>
        <td><button class="delete" type="button" data-fluid-delete-id="${record.id}">削除</button></td>
      </tr>
    `)
    .join("");

  const resetAt = getFluidResetAt();
  const currentTotal = fluidRecords
    .filter((record) => new Date(record.createdAt || `${record.date}T00:00:00`).getTime() >= resetAt)
    .reduce((total, record) => total + record.amount, 0);
  todayFluidTotal.textContent = formatMl(currentTotal);

  const sevenDaysAgo = new Date(`${today()}T00:00:00`);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
  const recentTotal = fluidRecords
    .filter((record) => new Date(`${record.date}T00:00:00`) >= sevenDaysAgo)
    .reduce((total, record) => total + record.amount, 0);
  fluidAverage.textContent = formatMl(Math.round(recentTotal / 7));
  latestFluid.textContent = fluidRecords[0] ? formatMl(fluidRecords[0].amount) : "-- ml";
}

function resetFluidCounter() {
  localStorage.setItem(fluidResetAtKey, String(Date.now()));
}

function getFluidResetAt() {
  return Number(localStorage.getItem(fluidResetAtKey) || 0);
}

function updatePreview() {
  const record = {
    dryWeight: toNumber(dryWeightInput.value),
    maxRemoval: toNumber(maxRemovalInput.value),
    preWeight: toNumber(preWeightInput.value),
    postWeight: toNumber(postWeightInput.value),
  };

  const previousPostWeight = getPreviousPostWeightForNewRecord();
  previewGain.textContent = Number.isFinite(record.preWeight) && previousPostWeight !== null
    ? formatKg(record.preWeight - previousPostWeight)
    : "-- kg";
  previewOverLimit.textContent = Number.isFinite(record.preWeight) && Number.isFinite(record.dryWeight) && Number.isFinite(record.maxRemoval)
    ? formatKg(calcOverLimit(record))
    : "-- kg";
}

function updateStatus(latest) {
  statusMessage.classList.remove("is-check");

  if (!latest) {
    statusMessage.textContent = "記録すると、次回からドライウェイトを自動で入れます。入力途中の内容は下書き保存されます。";
    return;
  }

  const gain = calcGain(latest);
  if (!Number.isFinite(gain)) {
    statusMessage.textContent = `前回のドライウェイト ${formatKg(latest.dryWeight)} を次回入力に引き継ぎます。入力途中の内容は下書き保存されます。`;
    return;
  }

  const overLimit = calcOverLimit(latest);
  if (overLimit > 0) {
    statusMessage.classList.add("is-check");
    statusMessage.textContent = `DW + 除水上限 ${formatKg(getMaxRemoval(latest))} を ${formatKg(overLimit)} オーバーしています。透析施設の指示に従って確認してください。`;
    return;
  }

  statusMessage.textContent = `DW + 除水上限 ${formatKg(getMaxRemoval(latest))} の範囲内です。前回のドライウェイトを次回入力に引き継ぎます。`;
}

function fillLastDryWeight() {
  if (dryWeightInput.value || !records.length) return;
  dryWeightInput.value = records[0].dryWeight.toFixed(1);
}

function loadRecords() {
  try {
    const parsed = JSON.parse(localStorage.getItem(storageKey) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveRecords() {
  localStorage.setItem(storageKey, JSON.stringify(records));
}

function loadFluidRecords() {
  try {
    const parsed = JSON.parse(localStorage.getItem(fluidStorageKey) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveFluidRecords() {
  localStorage.setItem(fluidStorageKey, JSON.stringify(fluidRecords));
}

function isValidRecord(record) {
  return record.date && [record.dryWeight, record.maxRemoval, record.preWeight, record.postWeight].every((value) => Number.isFinite(value) && value > 0);
}

function calcGain(record) {
  const previousPostWeight = getPreviousPostWeight(record);
  return previousPostWeight === null ? NaN : roundOne(record.preWeight - previousPostWeight);
}

function calcRemoval(record) {
  return roundOne(record.preWeight - record.postWeight);
}

function calcOverLimit(record) {
  return Math.max(0, roundOne(record.preWeight - (record.dryWeight + getMaxRemoval(record))));
}

function getMaxRemoval(record) {
  return Number.isFinite(record.maxRemoval) ? record.maxRemoval : toNumber(localStorage.getItem(maxRemovalKey) || "3.3");
}

function renderPlan() {
  const latest = records[0];
  if (!latest) {
    planLimit.textContent = "-- kg";
    planAllowance.textContent = "-- kg";
    planPerDay.textContent = "-- kg";
    return;
  }

  const limitWeight = calcLimitWeight(latest);
  const allowance = roundOne(limitWeight - latest.postWeight);
  planLimit.textContent = formatKg(limitWeight);
  planAllowance.textContent = allowance >= 0 ? formatKg(allowance) : `${formatKg(Math.abs(allowance))} 超過`;

  const days = daysUntil(nextDateInput.value);
  if (!days || allowance < 0) {
    planPerDay.textContent = "-- kg";
    return;
  }

  planPerDay.textContent = formatKg(allowance / days);
}

function nextDialysisDate() {
  const date = new Date(`${today()}T00:00:00`);
  for (let i = 1; i <= 7; i += 1) {
    date.setDate(date.getDate() + 1);
    if ([1, 3, 5].includes(date.getDay())) {
      const month = String(date.getMonth() + 1).padStart(2, "0");
      const day = String(date.getDate()).padStart(2, "0");
      return `${date.getFullYear()}-${month}-${day}`;
    }
  }
  return "";
}

function daysUntil(value) {
  if (!value) return null;
  const start = new Date(`${today()}T00:00:00`);
  const end = new Date(`${value}T00:00:00`);
  const diff = Math.ceil((end - start) / 86400000);
  return diff > 0 ? diff : null;
}

function renderChart() {
  if (!records.length) {
    chart.innerHTML = '<div class="chart-empty">記録を保存するとグラフが表示されます。</div>';
    return;
  }

  const ordered = [...records].sort((a, b) => a.date.localeCompare(b.date));
  const width = 760;
  const height = 260;
  const padding = { top: 24, right: 24, bottom: 42, left: 52 };
  const values = ordered.flatMap((record) => [record.preWeight, calcLimitWeight(record)]);
  const min = Math.floor(Math.min(...values) - 1);
  const max = Math.ceil(Math.max(...values) + 1);
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;
  const xStep = ordered.length > 1 ? plotWidth / (ordered.length - 1) : 0;

  const x = (index) => padding.left + (ordered.length > 1 ? index * xStep : plotWidth / 2);
  const y = (value) => padding.top + ((max - value) / (max - min)) * plotHeight;
  const points = (getter) => ordered.map((record, index) => `${x(index)},${y(getter(record))}`).join(" ");
  const yTicks = Array.from({ length: 5 }, (_, index) => min + ((max - min) / 4) * index);

  chart.innerHTML = `
    <svg viewBox="0 0 ${width} ${height}" role="img" aria-label="透析前体重と上限体重のグラフ">
      ${yTicks
        .map((tick) => {
          const tickY = y(tick);
          return `
            <line x1="${padding.left}" y1="${tickY}" x2="${width - padding.right}" y2="${tickY}" stroke="#e6eeee" />
            <text x="${padding.left - 10}" y="${tickY + 4}" text-anchor="end" font-size="11" fill="#64707d">${roundOne(tick).toFixed(1)}</text>
          `;
        })
        .join("")}
      <polyline points="${points(calcLimitWeight)}" fill="none" stroke="#d97706" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
      <polyline points="${points((record) => record.preWeight)}" fill="none" stroke="#0f766e" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
      ${ordered
        .map((record, index) => {
          const dotX = x(index);
          const preY = y(record.preWeight);
          const limitY = y(calcLimitWeight(record));
          const over = calcOverLimit(record) > 0;
          return `
            <circle cx="${dotX}" cy="${limitY}" r="4" fill="#d97706" />
            <circle cx="${dotX}" cy="${preY}" r="5" fill="${over ? "#b42318" : "#0f766e"}" />
            <text x="${dotX}" y="${height - 16}" text-anchor="middle" font-size="11" fill="#64707d">${formatShortDate(record.date)}</text>
          `;
        })
        .join("")}
    </svg>
  `;
}

function calcLimitWeight(record) {
  return roundOne(record.dryWeight + getMaxRemoval(record));
}

function formatShortDate(value) {
  const parts = value.split("-");
  return parts.length === 3 ? `${Number(parts[1])}/${Number(parts[2])}` : value;
}

function toNumber(value) {
  return Number.parseFloat(value);
}

function roundOne(value) {
  return Math.round(value * 10) / 10;
}

function formatKg(value) {
  return `${roundOne(value).toFixed(1)} kg`;
}

function formatMl(value) {
  return `${Math.round(value)} ml`;
}

function formatOptionalKg(value) {
  return Number.isFinite(value) ? formatKg(value) : "-- kg";
}

function csvCell(value) {
  return `"${String(value ?? "").replaceAll('"', '""')}"`;
}

function formatOptionalNumber(value) {
  return Number.isFinite(value) ? roundOne(value) : "";
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function today() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function createId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function getPreviousPostWeight(record) {
  const olderRecords = records
    .filter((candidate) => candidate.id !== record.id && candidate.date < record.date)
    .sort((a, b) => b.date.localeCompare(a.date));
  return olderRecords.length ? olderRecords[0].postWeight : null;
}

function getPreviousPostWeightForNewRecord() {
  if (!records.length) return null;
  const currentDate = dateInput.value || today();
  const olderRecords = records
    .filter((record) => record.date < currentDate)
    .sort((a, b) => b.date.localeCompare(a.date));
  return olderRecords.length ? olderRecords[0].postWeight : records[0].postWeight;
}
