const DEFAULT_MODEL="gemini-3.5-flash";
const DEFAULT_PROMPT="Solve the IXL question in this screenshot. Give me the straightforward correct answer only. Return no labels, explanations, steps, quotes, markdown, or extra text. If there is no clear answer, return NEEDS_REVIEW.";
(async()=>{
  const s=await chrome.storage.local.get({apiKey:"",model:DEFAULT_MODEL,prompt:DEFAULT_PROMPT,fallbackGeminiEnabled:true});
  document.getElementById("apiKey").value=s.apiKey;
  document.getElementById("model").value=s.model||DEFAULT_MODEL;
  document.getElementById("prompt").value=s.prompt||DEFAULT_PROMPT;
  document.getElementById("fallbackGeminiEnabled").checked=Boolean(s.fallbackGeminiEnabled);
})();
document.getElementById("save").addEventListener("click",async()=>{
  await chrome.storage.local.set({
    apiKey:document.getElementById("apiKey").value.trim(),
    model:document.getElementById("model").value.trim()||DEFAULT_MODEL,
    prompt:document.getElementById("prompt").value.trim()||DEFAULT_PROMPT,
    fallbackGeminiEnabled:document.getElementById("fallbackGeminiEnabled").checked
  });
  document.getElementById("saved").textContent="Saved.";
});
document.getElementById("openGemini").addEventListener("click",async()=>{
  const s=await chrome.storage.local.get({prompt:DEFAULT_PROMPT});
  await chrome.runtime.sendMessage({type:"OPEN_GEMINI_PROMPT",prompt:s.prompt||DEFAULT_PROMPT});
});
document.getElementById("shortcuts").addEventListener("click",()=>chrome.tabs.create({url:"chrome://extensions/shortcuts"}));
