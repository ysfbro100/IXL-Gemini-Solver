const analysisEl=document.getElementById("analysis");const statusEl=document.getElementById("status");
async function refresh(){const s=await chrome.storage.local.get(["lastAnalysis","analysisStatus","lastError"]);analysisEl.textContent=s.lastAnalysis||"No analysis yet.";statusEl.textContent=s.analysisStatus||(s.lastError?"There was a problem.":"");}
document.getElementById("capture").addEventListener("click",async()=>{statusEl.textContent="Capturing and asking Gemini…";await chrome.runtime.sendMessage({type:"CAPTURE_ANALYZE"});setTimeout(refresh,800);setTimeout(refresh,3000);setTimeout(refresh,7000);});
document.getElementById("copy").addEventListener("click",async()=>{const s=await chrome.storage.local.get("lastAnalysis");if(s.lastAnalysis){await navigator.clipboard.writeText(s.lastAnalysis);statusEl.textContent="Copied analysis."}});
refresh();
