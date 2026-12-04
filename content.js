// content.js — runs on X.com pages.
//
// By default, tweets are scored only when the user clicks "Scan page" in the
// popup. Enable "Continuous mode" to auto-score tweets as they appear.
//
// Pop-out behaviour: tweets remain visible while awaiting a score and are only
// hidden (when filtering is on) once the result arrives.

const SCORED_ATTR      = "data-pangram-scored";
const CONFIDENCE_ATTR  = "data-pangram-confidence";
const scoreCache       = new Map(); // tweetId → { score, confidence }

// ── Helpers ──────────────────────────────────────────────────────────────────

function getTweetId(article) {
  const link = article.querySelector('a[href*="/status/"]');
  if (!link) return null;
  const m = link.href.match(/\/status\/(\d+)/);
  return m ? m[1] : null;
}

function getTweetText(article) {
  const el = article.querySelector('[data-testid="tweetText"]');
  return el ? el.innerText.trim() : null;
}

function scoreColor(score) {
  if (score >= 70) return "#ef4444"; // red   — high AI
  if (score >= 40) return "#f59e0b"; // amber — mixed
  return "#22c55e";                  // green — human
}

function attachBadge(article, score, confidence) {
  article.querySelector(".pangram-badge")?.remove();

  const badge = document.createElement("span");
  badge.className = "pangram-badge";
  badge.textContent = `Pangram ${score} · ${confidence}`;
  badge.style.setProperty("--pgr-color", scoreColor(score));

  const actionBar = article.querySelector('[role="group"]');
  if (actionBar) {
    actionBar.parentElement.insertBefore(badge, actionBar);
  } else {
    article.appendChild(badge);
  }
}

function applyVisibility(article, score, settings) {
  if (!settings.filterEnabled) {
    article.style.removeProperty("display");
    return;
  }
  const min = settings.minScore ?? 0;
  const max = settings.maxScore ?? 100;
  article.style.display = (score >= min && score <= max) ? "" : "none";
}

// ── Core processing ───────────────────────────────────────────────────────────

async function processArticle(article) {
  if (article.hasAttribute(SCORED_ATTR)) return;
  article.setAttribute(SCORED_ATTR, "pending");

  const text = getTweetText(article);
  if (!text) {
    article.removeAttribute(SCORED_ATTR);
    return;
  }

  const tweetId  = getTweetId(article);
  const settings = await chrome.storage.sync.get([
    "apiKey", "minScore", "maxScore", "filterEnabled",
  ]);

  if (!settings.apiKey) {
    article.removeAttribute(SCORED_ATTR);
    return;
  }

  let score, confidence;

  if (tweetId && scoreCache.has(tweetId)) {
    ({ score, confidence } = scoreCache.get(tweetId));
  } else {
    const response = await chrome.runtime.sendMessage({
      type: "SCORE_TEXT",
      text,
      apiKey: settings.apiKey,
    });

    if (response.error) {
      console.warn("[Pander]", response.error);
      article.removeAttribute(SCORED_ATTR);
      return;
    }

    ({ score, confidence } = response);
    if (tweetId) scoreCache.set(tweetId, { score, confidence });
  }

  article.setAttribute(SCORED_ATTR, String(score));
  article.setAttribute(CONFIDENCE_ATTR, confidence);
  attachBadge(article, score, confidence);
  applyVisibility(article, score, settings);
}

// ── Scan all unscored tweets currently in the DOM ─────────────────────────────

function scanPage() {
  document.querySelectorAll('article[data-testid="tweet"]').forEach(processArticle);
}

// ── Continuous mode — MutationObserver ───────────────────────────────────────

let observer = null;

function startObserver() {
  if (observer) return;
  observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (node.nodeType !== Node.ELEMENT_NODE) continue;
        if (node.matches?.('article[data-testid="tweet"]')) {
          processArticle(node);
        } else {
          node.querySelectorAll?.('article[data-testid="tweet"]').forEach(processArticle);
        }
      }
    }
  });
  observer.observe(document.body, { childList: true, subtree: true });
}

function stopObserver() {
  observer?.disconnect();
  observer = null;
}

// ── Re-apply visibility + sync continuous mode when settings change ───────────

chrome.storage.onChanged.addListener(() => {
  chrome.storage.sync.get(
    ["minScore", "maxScore", "filterEnabled", "continuousMode"],
    (settings) => {
      document.querySelectorAll(`article[${SCORED_ATTR}]`).forEach((article) => {
        const score = parseInt(article.getAttribute(SCORED_ATTR), 10);
        if (!isNaN(score)) applyVisibility(article, score, settings);
      });
      if (settings.continuousMode) startObserver();
      else stopObserver();
    }
  );
});

// ── Listen for messages from the popup ───────────────────────────────────────

chrome.runtime.onMessage.addListener((message) => {
  if (message.type === "SCAN_PAGE") scanPage();
});

// ── Init: start observer only if continuous mode was already enabled ──────────

chrome.storage.sync.get(["continuousMode"], (settings) => {
  if (settings.continuousMode) startObserver();
});
