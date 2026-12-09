const statusEl=document.getElementById("status");
const answerEl=document.getElementById("answer");

async function refresh(){
  const s=await chrome.storage.local.get(["lastAnswer","lastError","analysisStatus","lastFillStatus","darkTheme"]);
  answerEl.textContent=s.lastAnswer||"No answer yet.";
  statusEl.textContent=s.lastFillStatus||s.analysisStatus||(s.lastError?"There was a problem.":"Ready.");
  document.body.classList.toggle("dark",Boolean(s.darkTheme));
  document.getElementById("darkTheme").checked=Boolean(s.darkTheme);
}

document.getElementById("openGemini").addEventListener("click",async()=>{
  statusEl.textContent="Capturing IXL and opening Gemini…";
  try{const result=await chrome.runtime.sendMessage({type:"OPEN_GEMINI_WITH_SCREENSHOT"});statusEl.textContent=result?.ok?"Screenshot and prompt are ready in Gemini.":result?.reason||"Could not open Gemini.";}catch(error){statusEl.textContent=`Could not open Gemini: ${error.message}`;}
});

document.getElementById("copy").addEventListener("click",async()=>{const s=await chrome.storage.local.get("lastAnswer");if(s.lastAnswer){await navigator.clipboard.writeText(s.lastAnswer);statusEl.textContent="Answer copied.";}});
document.getElementById("darkTheme").addEventListener("change",async event=>{await chrome.storage.local.set({darkTheme:event.target.checked});document.body.classList.toggle("dark",event.target.checked);});
chrome.storage.onChanged.addListener((changes,area)=>{if(area=== "local"&&["lastAnswer","lastError","analysisStatus","lastFillStatus","darkTheme"].some(key=>key in changes))refresh();});
refresh();
