const DEFAULT_MODEL = "gemini-3.5-flash";
const DEFAULT_PROMPT = "Read the education question in this screenshot. If it has a text answer, return only the exact answer with no explanation, labels, or quotes. If it is multiple choice, return only the exact choice text or letter. If the screenshot is unclear, return NEEDS_REVIEW.";
(async () => {
  const s = await chrome.storage.local.get({apiKey: "", model: DEFAULT_MODEL, prompt: DEFAULT_PROMPT});
  document.getElementById("apiKey").value = s.apiKey;
  document.getElementById("model").value = s.model || DEFAULT_MODEL;
  document.getElementById("prompt").value = s.prompt || DEFAULT_PROMPT;
})();
document.getElementById("save").addEventListener("click", async () => {
  await chrome.storage.local.set({
    apiKey: document.getElementById("apiKey").value.trim(),
    model: document.getElementById("model").value.trim() || DEFAULT_MODEL,
    prompt: document.getElementById("prompt").value.trim() || DEFAULT_PROMPT
  });
  document.getElementById("saved").textContent = "Saved.";
});
document.getElementById("shortcuts").addEventListener("click", () => chrome.tabs.create({url: "chrome://extensions/shortcuts"}));
