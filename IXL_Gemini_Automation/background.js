import {askGemini} from "./gemini.js";

const DEFAULT_MODEL = "gemini-3.5-flash";
const DEFAULT_PROMPT = "Solve the IXL question in this screenshot. Give me the straightforward correct answer only. Return no labels, explanations, steps, quotes, markdown, or extra text. If there is no clear answer, return NEEDS_REVIEW.";
let busy = false;

async function getSettings() {
  return chrome.storage.local.get({apiKey:"", model:DEFAULT_MODEL, prompt:DEFAULT_PROMPT});
}

async function writeScreenshotAndPromptToGeminiTab(tabId, dataUrl, prompt) {
  await chrome.scripting.executeScript({
    target:{tabId},
    args:[dataUrl, prompt],
    func: async (imageDataUrl, text) => {
      const waitForEditor = async () => {
        const until = Date.now() + 15000;
        while (Date.now() < until) {
          const editor = document.querySelector('textarea, [contenteditable="true"]');
          if (editor) return editor;
          await new Promise(resolve => setTimeout(resolve, 200));
        }
        return null;
      };

      const editor = await waitForEditor();

      try {
        const blob = await (await fetch(imageDataUrl)).blob();
        if (navigator.clipboard?.write && window.ClipboardItem) {
          await navigator.clipboard.write([
            new ClipboardItem({
              "text/plain": new Blob([text], {type:"text/plain"}),
              [blob.type || "image/png"]: blob
            })
          ]);
        }
      } catch (_) {
        try { await navigator.clipboard?.writeText(text); } catch (_) {}
      }

      if (editor) {
        if (editor.isContentEditable) {
          editor.textContent = text;
          editor.dispatchEvent(new InputEvent("input", {bubbles:true, inputType:"insertText", data:text}));
        } else {
          const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set;
          if (setter) setter.call(editor, text); else editor.value = text;
          editor.dispatchEvent(new InputEvent("input", {bubbles:true, inputType:"insertText", data:text}));
        }
        editor.focus();
      }

      return {ready:Boolean(editor), clipboardReady:document.hasFocus()};
    }
  });
}

async function openGeminiWithScreenshot(dataUrl, prompt) {
  const [tab] = await chrome.tabs.query({active:true, lastFocusedWindow:true});
  const geminiTab = await chrome.tabs.create({url:"https://gemini.google.com/app", active:true});

  if (geminiTab?.id) {
    await new Promise(resolve => setTimeout(resolve, 1200));
    await writeScreenshotAndPromptToGeminiTab(geminiTab.id, dataUrl, prompt);
  }

  await chrome.storage.local.set({
    analysisStatus:"Screenshot and prompt prepared in Gemini. Review, attach if needed, and send yourself.",
    lastError:false,
    lastUpdated:Date.now()
  });
  return {ok:true, geminiTabId:geminiTab?.id, originalTabId:tab?.id};
}

async function manualGeminiFallback() {
  const settings = await getSettings();
  const [tab] = await chrome.tabs.query({active:true, lastFocusedWindow:true});
  if (!tab?.id || !tab.windowId) throw new Error("No active tab found.");

  const dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, {format:"png"});
  return openGeminiWithScreenshot(dataUrl, settings.prompt || DEFAULT_PROMPT);
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "OPEN_GEMINI_WITH_SCREENSHOT") {
    manualGeminiFallback().then(sendResponse).catch(error => sendResponse({ok:false, reason:error.message}));
    return true;
  }
});
