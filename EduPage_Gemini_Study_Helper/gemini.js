export async function askGemini({apiKey, model, base64Png}) {
  if (!apiKey) throw new Error("Add a Gemini API key in settings.");
  const prompt = `Analyze this school multiple-choice screenshot. Output plain text with these sections:\nQUESTION NUMBER: ...\nQUESTION: ...\nCHOICES:\n- ...\nRECOMMENDED ANSWER: ...\nEXPLANATION: ...\nBe concise. Identify every visible choice. If an image or diagram is unclear, say that. Do not select or submit anything.`;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const response = await fetch(url, {method: "POST", headers: {"Content-Type":"application/json"}, body: JSON.stringify({contents:[{parts:[{text:prompt},{inline_data:{mime_type:"image/png",data:base64Png}}]}],generationConfig:{temperature:0.2,maxOutputTokens:700}})});
  const payload = await response.json();
  if (!response.ok) throw new Error(payload?.error?.message || `Gemini request failed (${response.status})`);
  const text = (payload.candidates?.[0]?.content?.parts || []).map(p=>p.text||"").join("\n").trim();
  return text || "Gemini returned no text.";
}
