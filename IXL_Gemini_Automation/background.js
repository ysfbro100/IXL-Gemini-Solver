import {askGemini} from "./gemini.js";

const DEFAULT_MODEL = "gemini-3.5-flash";
const DEFAULT_PROMPT = "Read the education question in this screenshot. Return only the exact answer to enter. Do not add apostrophes, quotation marks, labels, explanations, or markdown. If it is a number or word, return just that text. If unclear, return NEEDS_REVIEW.";
const AURA_ID = "ixl-gemini-working-aura";
let busy = false;
let activeTabId = null;

chrome.action.onClicked.addListener(() => chrome.runtime.openOptionsPage());

async function getSettings() {
  return chrome.storage.local.get({apiKey: "", model: DEFAULT_MODEL, prompt: DEFAULT_PROMPT});
}

async function setAura(tabId, enabled) {
  try {
    await chrome.scripting.executeScript({
      target: {tabId},
      args: [enabled, AURA_ID],
      func: (show, id) => {
        document.getElementById(id)?.remove();
        if (!show || !document.documentElement) return;

        const frame = document.createElement("div");
        frame.id = id;
        frame.setAttribute("aria-hidden", "true");
        Object.assign(frame.style, {
          position: "fixed",
          inset: "0",
          zIndex: "2147483647",
          pointerEvents: "none",
          border: "4px solid rgba(59, 130, 246, 0.9)",
          boxShadow: "inset 0 0 24px 6px rgba(37, 99, 235, 0.45), 0 0 18px 4px rgba(59, 130, 246, 0.72)",
          animation: "ixlGeminiAuraPulse 1.4s ease-in-out infinite alternate"
        });

        const style = document.createElement("style");
        style.textContent = `@keyframes ixlGeminiAuraPulse { from { opacity: .55; } to { opacity: 1; } }`;
        frame.appendChild(style);
        document.documentElement.appendChild(frame);
      }
    });
  } catch (_) {
    // The target may be a restricted page or may have closed during processing.
  }
}

async function cleanAnswer(answer) {
  return (answer || "")
    .replace(/^```(?:text|plaintext)?\s*/i, "")
    .replace(/\s*```\s*$/i, "")
    .replace(/^\s*(?:["'“”‘’]+|\*\*|_|`+)\s*/, "")
    .replace(/\s*(?:["'“”‘’]+|\*\*|_|`+)\s*$/, "")
    .replace(/^\s*answer\s*[:=]\s*/i, "")
    .trim();
}

async function fillAnswer(tabId, answer) {
  const [{result}] = await chrome.scripting.executeScript({
    target: {tabId},
    args: [answer],
    func: (text) => {
      const visible = el => {
        const r = el.getBoundingClientRect();
        const s = getComputedStyle(el);
        return r.width > 0 && r.height > 0 && s.display !== "none" && s.visibility !== "hidden";
      };
      const fields = [...document.querySelectorAll('input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="submit"]):not([type="button"]), textarea, [contenteditable="true"]')]
        .filter(el => visible(el) && !el.disabled && !el.readOnly);
      if (!fields.length) return {ok: false, reason: "No visible answer field found."};
      const field = fields.find(el => /answer|response|input/i.test([
        el.getAttribute("aria-label") || "", el.placeholder || "", el.name || "", el.id || ""
      ].join(" "))) || fields[0];

      field.scrollIntoView({block: "center", behavior: "instant"});
      field.click();
      field.focus();
      if (field.isContentEditable) {
        field.textContent = text;
        field.dispatchEvent(new InputEvent("input", {bubbles: true, inputType: "insertText", data: text}));
      } else {
        const proto = field.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
        const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
        if (setter) setter.call(field, text); else field.value = text;
        field.dispatchEvent(new InputEvent("input", {bubbles: true, inputType: "insertText", data: text}));
        field.dispatchEvent(new Event("change", {bubbles: true}));
      }
      field.focus();
      return {ok: true};
    }
  });
  return result;
}

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); } catch (_) {}
}

async function captureAndFill() {
  if (busy) return {ok: false, reason: "Already processing."};
  busy = true;
  try {
    const settings = await getSettings();
    const [tab] = await chrome.tabs.query({active: true, lastFocusedWindow: true});
    if (!tab?.id || !tab.windowId) throw new Error("No active tab found.");
    activeTabId = tab.id;

    // Capture before rendering the indicator so the aura is not included in the question screenshot.
    const dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, {format: "png"});
    await setAura(tab.id, true);

    const base64 = dataUrl.split(",")[1];
    let answer = await askGemini({apiKey: settings.apiKey, model: settings.model || DEFAULT_MODEL, prompt: settings.prompt || DEFAULT_PROMPT, base64Png: base64});
    answer = await cleanAnswer(answer);
    if (!answer || /NEEDS_REVIEW/i.test(answer)) {
      await chrome.storage.local.set({lastAnswer: answer || "Gemini returned no answer.", lastError: true, lastUpdated: Date.now()});
      return {ok: false, reason: answer || "No usable answer."};
    }
    await chrome.storage.local.set({lastAnswer: answer, lastError: false, lastUpdated: Date.now()});
    await copyText(answer);
    const result = await fillAnswer(tab.id, answer);
    await chrome.storage.local.set({lastFillStatus: result.ok ? "Filled and focused for review. Press Enter yourself." : result.reason});
    return result.ok ? {ok: true, answer} : {ok: false, reason: result.reason, answer};
  } catch (error) {
    await chrome.storage.local.set({lastAnswer: `Error: ${error.message}`, lastError: true, lastUpdated: Date.now()});
    return {ok: false, reason: error.message};
  } finally {
    if (activeTabId !== null) await setAura(activeTabId, false);
    activeTabId = null;
    busy = false;
  }
}

chrome.commands.onCommand.addListener(async command => {
  if (command === "capture-and-fill") await captureAndFill();
  if (command === "fill-last-answer") {
    const [tab] = await chrome.tabs.query({active: true, lastFocusedWindow: true});
    const {lastAnswer} = await chrome.storage.local.get("lastAnswer");
    if (tab?.id && lastAnswer && !lastAnswer.startsWith("Error:")) await fillAnswer(tab.id, await cleanAnswer(lastAnswer));
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "CAPTURE_AND_FILL") { captureAndFill().then(sendResponse); return true; }
});
