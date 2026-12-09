const DEFAULT_MODEL = "gemini-2.5-flash";
let busy = false;

async function captureAndAnalyze() {
  if (busy) return;
  busy = true;
  try {
    const settings = await chrome.storage.local.get({apiKey:"",model:DEFAULT_MODEL});
    const [tab] = await chrome.tabs.query({active:true,lastFocusedWindow:true});
    if (!tab?.id || !tab.windowId) throw new Error("No active tab found.");
    await chrome.storage.local.set({analysisStatus:"Capturing screenshot…", lastError:false});
    const dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId,{format:"png"});
    const base64 = dataUrl.split(",")[1];
    const {askGemini} = await import(chrome.runtime.getURL("gemini.js"));
    await chrome.storage.local.set({analysisStatus:"Asking Gemini…"});
    const analysis = await askGemini({apiKey:settings.apiKey,model:settings.model||DEFAULT_MODEL,base64Png:base64});
    await chrome.storage.local.set({lastAnalysis:analysis,analysisStatus:"Analysis ready.",lastError:false,lastUpdated:Date.now()});
  } catch (error) {
    await chrome.storage.local.set({lastAnalysis:`Error: ${error.message}`,analysisStatus:"There was a problem.",lastError:true,lastUpdated:Date.now()});
  } finally {
    busy=false;
  }
}

chrome.commands.onCommand.addListener(command=>{if(command=== "capture-analyze") captureAndAnalyze();});
chrome.runtime.onMessage.addListener((message,sender,sendResponse)=>{if(message?.type=== "CAPTURE_ANALYZE"){captureAndAnalyze().then(()=>sendResponse({ok:true}));return true;}});
