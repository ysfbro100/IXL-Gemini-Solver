const answerEl = document.getElementById("answer");
const statusEl = document.getElementById("status");

async function refresh() {
  const state = await chrome.storage.local.get(["lastAnswer", "lastError", "analysisStatus", "lastFillStatus", "darkTheme"]);
  answerEl.textContent = state.lastAnswer || "No answer yet.";
  statusEl.textContent = state.lastFillStatus || state.analysisStatus || (state.lastError ? "There was a problem." : "Ready.");
  document.body.classList.toggle("dark", Boolean(state.darkTheme));
  document.getElementById("darkTheme").checked = Boolean(state.darkTheme);
}

document.getElementById("capture").addEventListener("click", async event => {
  const button = event.currentTarget;
  button.disabled = true;
  statusEl.textContent = "Capturing the IXL question and asking Gemini…";
  try {
    await chrome.runtime.sendMessage({type:"CAPTURE_AND_FILL"});
    await refresh();
  } catch (error) {
    statusEl.textContent = `Could not start: ${error.message}`;
  } finally {
    button.disabled = false;
  }
});

document.getElementById("copy").addEventListener("click", async () => {
  const {lastAnswer} = await chrome.storage.local.get("lastAnswer");
  if (lastAnswer) {
    await navigator.clipboard.writeText(lastAnswer);
    statusEl.textContent = "Answer copied.";
  }
});

document.getElementById("darkTheme").addEventListener("change", async event => {
  await chrome.storage.local.set({darkTheme:event.target.checked});
  document.body.classList.toggle("dark", event.target.checked);
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && ["lastAnswer", "lastError", "analysisStatus", "lastFillStatus", "darkTheme"].some(key => key in changes)) refresh();
});
refresh();
