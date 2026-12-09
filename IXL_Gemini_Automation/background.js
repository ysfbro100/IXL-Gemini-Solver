import {askGemini} from "./gemini.js";

const DEFAULT_MODEL = "gemini-3.5-flash";
const DEFAULT_PROMPT = "Solve the IXL question in this screenshot. Give me the straightforward correct answer only. Return no labels, explanations, steps, quotes, markdown, or extra text. If there is no clear answer, return NEEDS_REVIEW.";
const BUSY_STYLE_ID = "ixl-gemini-busy-style";
const AURA_ID = "ixl-gemini-working-aura";
let busy = false;
let activeTabId = null;

async function getSettings() {
  return chrome.storage.local.get({
    apiKey: "", model: DEFAULT_MODEL, prompt: DEFAULT_PROMPT,
    fallbackGeminiEnabled: true
  });
}

function cleanAnswer(answer) {
  return (answer || "")
    .replace(/^```(?:text|plaintext)?\s*/i, "")
    .replace(/\s*```\s*$/i, "")
    .replace(/^\s*(?:["“”]+|\*\*|_|`+)\s*/, "")
    .replace(/\s*(?:["“”]+|\*\*|_|`+)\s*$/, "")
    .replace(/^\s*answer\s*[:=]\s*/i, "")
    .trim();
}

async function setPageBusy(tabId, enabled) {
  try {
    await chrome.scripting.executeScript({
      target: {tabId},
      args: [enabled, BUSY_STYLE_ID, AURA_ID],
      func: (show, styleId, auraId) => {
        document.getElementById(styleId)?.remove();
        document.getElementById(auraId)?.remove();
        if (!show || !document.documentElement) return;

        const style = document.createElement("style");
        style.id = styleId;
        style.textContent = `html,html *,body,body *{cursor:progress!important}`;
        document.documentElement.appendChild(style);

        const aura = document.createElement("div");
        aura.id = auraId;
        aura.setAttribute("aria-hidden", "true");
        Object.assign(aura.style, {
          position:"fixed", inset:"0", zIndex:"2147483647", pointerEvents:"none",
          border:"4px solid rgba(59,130,246,.9)",
          boxShadow:"inset 0 0 24px 6px rgba(37,99,235,.45),0 0 18px 4px rgba(59,130,246,.72)",
          animation:"ixlGeminiAuraPulse 1.4s ease-in-out infinite alternate"
        });
        const animation = document.createElement("style");
        animation.textContent = "@keyframes ixlGeminiAuraPulse{from{opacity:.55}to{opacity:1}}";
        aura.appendChild(animation);
        document.documentElement.appendChild(aura);
      }
    });
  } catch (_) {}
}

async function fillAnswer(tabId, answer) {
  const [{result}] = await chrome.scripting.executeScript({
    target: {tabId}, args: [answer],
    func: text => {
      const visible = el => { const r=el.getBoundingClientRect(); const s=getComputedStyle(el); return r.width>0&&r.height>0&&s.display!=="none"&&s.visibility!=="hidden"; };
      const fields=[...document.querySelectorAll('input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="submit"]):not([type="button"]),textarea,[contenteditable="true"]')].filter(el=>visible(el)&&!el.disabled&&!el.readOnly);
      if(!fields.length)return{ok:false,reason:"No visible answer field found."};
      const field=fields.find(el=>/answer|response|input/i.test([el.getAttribute("aria-label")||"",el.placeholder||"",el.name||"",el.id||""].join(" ")))||fields[0];
      field.scrollIntoView({block:"center",behavior:"instant"}); field.click(); field.focus();
      if(field.isContentEditable){field.textContent=text;field.dispatchEvent(new InputEvent("input",{bubbles:true,inputType:"insertText",data:text}));}
      else{const proto=field.tagName=== "TEXTAREA"?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;const setter=Object.getOwnPropertyDescriptor(proto,"value")?.set;if(setter)setter.call(field,text);else field.value=text;field.dispatchEvent(new InputEvent("input",{bubbles:true,inputType:"insertText",data:text}));field.dispatchEvent(new Event("change",{bubbles:true}));}
      field.focus();return{ok:true};
    }
  });
  return result;
}

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); } catch (_) {}
}

function isApiCapacityError(error) {
  const message = String(error?.message || error || "").toLowerCase();
  return /high demand|quota|resource exhausted|429|rate limit|capacity|temporarily unavailable|503/.test(message);
}

async function openGeminiWithPrompt(prompt) {
  const instruction = `${prompt}\n\nI am solving an IXL question. Please open/attach my screenshot manually, then return only the straightforward answer to enter. Do not explain.`;
  await chrome.tabs.create({url:`https://gemini.google.com/app?q=${encodeURIComponent(instruction)}`, active:true});
  await chrome.storage.local.set({
    analysisStatus:"API unavailable. Gemini was opened with the prompt. Attach the screenshot there.",
    lastError:true,
    lastUpdated:Date.now()
  });
}

async function captureAndFill() {
  if (busy) return {ok:false,reason:"Already processing."};
  busy=true;
  try {
    const settings=await getSettings();
    const [tab]=await chrome.tabs.query({active:true,lastFocusedWindow:true});
    if(!tab?.id||!tab.windowId)throw new Error("No active tab found.");
    activeTabId=tab.id;
    await chrome.storage.local.set({analysisStatus:"Capturing IXL question…",lastError:false});

    const dataUrl=await chrome.tabs.captureVisibleTab(tab.windowId,{format:"png"});
    await setPageBusy(tab.id,true);

    let answerRaw;
    try {
      answerRaw=await askGemini({apiKey:settings.apiKey,model:settings.model||DEFAULT_MODEL,prompt:settings.prompt||DEFAULT_PROMPT,base64Png:dataUrl.split(",")[1]});
    } catch (error) {
      if (settings.fallbackGeminiEnabled && isApiCapacityError(error)) {
        await openGeminiWithPrompt(settings.prompt||DEFAULT_PROMPT);
        return {ok:false,reason:"API unavailable. Gemini fallback opened.",fallback:true};
      }
      throw error;
    }

    const answer=cleanAnswer(answerRaw);
    if(!answer||/NEEDS_REVIEW/i.test(answer)){const message=answer||"Gemini returned no answer.";await chrome.storage.local.set({lastAnswer:message,lastError:true,analysisStatus:"Needs review.",lastUpdated:Date.now()});return{ok:false,reason:message};}

    await chrome.storage.local.set({lastAnswer:answer,lastError:false,analysisStatus:"Answer ready.",lastUpdated:Date.now()});
    await copyText(answer);
    const result=await fillAnswer(tab.id,answer);
    const status=result.ok?"Answer filled and focused. Press Enter yourself.":result.reason;
    await chrome.storage.local.set({lastFillStatus:status,analysisStatus:status});
    return result.ok?{ok:true,answer}:{ok:false,reason:result.reason,answer};
  } catch(error){
    await chrome.storage.local.set({lastAnswer:`Error: ${error.message}`,lastError:true,analysisStatus:"Request failed.",lastUpdated:Date.now()});
    return{ok:false,reason:error.message};
  } finally{
    if(activeTabId!==null)await setPageBusy(activeTabId,false);
    activeTabId=null;busy=false;
  }
}

chrome.commands.onCommand.addListener(command=>{
  if(command=== "capture-and-fill")captureAndFill();
  if(command=== "fill-last-answer")(async()=>{const [tab]=await chrome.tabs.query({active:true,lastFocusedWindow:true});const {lastAnswer}=await chrome.storage.local.get("lastAnswer");if(tab?.id&&lastAnswer&&!lastAnswer.startsWith("Error:"))await fillAnswer(tab.id,cleanAnswer(lastAnswer));})();
});

chrome.runtime.onMessage.addListener((message,sender,sendResponse)=>{
  if(message?.type=== "OPEN_GEMINI_PROMPT")openGeminiWithPrompt(message.prompt||DEFAULT_PROMPT).then(()=>sendResponse({ok:true}));
  if(message?.type=== "CAPTURE_AND_FILL"){captureAndFill().then(sendResponse);return true;}
});
