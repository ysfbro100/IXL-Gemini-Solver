export async function askGemini({ apiKey, model, prompt, base64Png }) {
  if (!apiKey) throw new Error("Add a Gemini API key in the extension settings.");
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const response = await fetch(url, {
    method: "POST",
    headers: {"Content-Type": "application/json"},
    body: JSON.stringify({
      contents: [{parts: [{text: prompt}, {inline_data: {mime_type: "image/png", data: base64Png}}]}],
      generationConfig: {temperature: 0.1, maxOutputTokens: 300}
    })
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload?.error?.message || `Gemini request failed (${response.status})`);
  return (payload.candidates?.[0]?.content?.parts || []).map(p => p.text || "").join("\n").trim();
}
