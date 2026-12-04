// Service worker — handles Pangram API requests on behalf of the content
// script to avoid CORS restrictions.
//
// Flow:
//   1. POST /task  → { task_id }
//   2. Poll GET /task/{task_id} until stage === "STAGE_SUCCESS"
//   3. Return fraction_ai (0.0–1.0) scaled to 0–100

const BASE_URL       = "https://text.external-api.pangram.com";
const MAX_POLLS      = 12;
const POLL_INTERVAL  = 1500; // ms between polls

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchScore(text, apiKey) {
  // Step 1: submit task
  const submitRes = await fetch(`${BASE_URL}/task`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
    },
    body: JSON.stringify({ text }),
  });

  if (!submitRes.ok) throw new Error(`Submit failed: HTTP ${submitRes.status}`);

  const { task_id } = await submitRes.json();
  if (!task_id) throw new Error("No task_id in submit response");

  // Step 2: poll for result
  for (let i = 0; i < MAX_POLLS; i++) {
    await sleep(POLL_INTERVAL);

    const pollRes = await fetch(`${BASE_URL}/task/${task_id}`, {
      headers: { "x-api-key": apiKey },
    });

    if (!pollRes.ok) throw new Error(`Poll failed: HTTP ${pollRes.status}`);

    const data = await pollRes.json();

    if (data.stage === "STAGE_SUCCESS") {
      if (data.fraction_ai == null) throw new Error("fraction_ai missing from response");
      return {
        score:      Math.round(data.fraction_ai * 100),
        confidence: data.windows?.[0]?.confidence ?? "Unknown",
      };
    }

    if (data.stage === "STAGE_FAILED") throw new Error("Pangram task failed");

    // Any other stage (e.g. STAGE_PENDING) — keep polling
  }

  throw new Error(`Timed out after ${MAX_POLLS} polls`);
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type !== "SCORE_TEXT") return false;

  fetchScore(message.text, message.apiKey)
    .then(({ score, confidence }) => sendResponse({ score, confidence }))
    .catch((err) => {
      console.error("[Pander]", err.message);
      sendResponse({ error: err.message });
    });

  // Keep channel open for async response.
  return true;
});
