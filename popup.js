const apiKeyInput      = document.getElementById("apiKey");
const filterToggle     = document.getElementById("filterEnabled");
const continuousToggle = document.getElementById("continuousMode");
const minSlider        = document.getElementById("minScore");
const maxSlider        = document.getElementById("maxScore");
const minVal           = document.getElementById("minVal");
const maxVal           = document.getElementById("maxVal");
const saveBtn          = document.getElementById("save");
const scanBtn          = document.getElementById("scan");
const statusEl         = document.getElementById("status");

// ── Load saved settings ───────────────────────────────────────────────────────

chrome.storage.sync.get(
  { apiKey: "", filterEnabled: false, continuousMode: false, minScore: 0, maxScore: 100 },
  (settings) => {
    apiKeyInput.value        = settings.apiKey;
    filterToggle.checked     = settings.filterEnabled;
    continuousToggle.checked = settings.continuousMode;
    minSlider.value          = settings.minScore;
    maxSlider.value          = settings.maxScore;
    minVal.textContent       = settings.minScore;
    maxVal.textContent       = settings.maxScore;
  }
);

// ── Live slider labels ────────────────────────────────────────────────────────

minSlider.addEventListener("input", () => {
  const v = parseInt(minSlider.value, 10);
  if (v > parseInt(maxSlider.value, 10)) { maxSlider.value = v; maxVal.textContent = v; }
  minVal.textContent = v;
});

maxSlider.addEventListener("input", () => {
  const v = parseInt(maxSlider.value, 10);
  if (v < parseInt(minSlider.value, 10)) { minSlider.value = v; minVal.textContent = v; }
  maxVal.textContent = v;
});

// ── Save ──────────────────────────────────────────────────────────────────────

saveBtn.addEventListener("click", () => {
  chrome.storage.sync.set({
    apiKey:         apiKeyInput.value.trim(),
    filterEnabled:  filterToggle.checked,
    continuousMode: continuousToggle.checked,
    minScore:       parseInt(minSlider.value, 10),
    maxScore:       parseInt(maxSlider.value, 10),
  }, () => {
    statusEl.textContent = "Saved!";
    setTimeout(() => { statusEl.textContent = ""; }, 1500);
  });
});

// ── Scan page ─────────────────────────────────────────────────────────────────

scanBtn.addEventListener("click", async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return;

  scanBtn.disabled = true;
  scanBtn.textContent = "Scanning…";

  chrome.tabs.sendMessage(tab.id, { type: "SCAN_PAGE" });

  // Re-enable after a moment — actual completion happens asynchronously on the page.
  setTimeout(() => {
    scanBtn.disabled = false;
    scanBtn.textContent = "Scan page";
  }, 2000);
});
