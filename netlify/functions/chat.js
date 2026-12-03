
/* SENTRA AI V2 — Netlify serverless chat endpoint
   Set GROQ_API_KEY in Netlify environment variables. Never commit the key. */
exports.handler = async function (event) {
  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 204, headers: corsHeaders(), body: "" };
  }
  if (event.httpMethod !== "POST") {
    return json(405, { error: "Method not allowed." });
  }

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return json(500, { error: "AI service is not configured yet. Add GROQ_API_KEY in Netlify environment variables." });

  let payload;
  try { payload = JSON.parse(event.body || "{}"); }
  catch (_) { return json(400, { error: "Invalid request body." }); }

  if (!Array.isArray(payload.messages) || payload.messages.length === 0) {
    return json(400, { error: "A messages array is required." });
  }

  const messages = payload.messages
    .filter((m) => m && ["system", "user", "assistant"].includes(m.role) && typeof m.content === "string")
    .slice(-22);
  if (!messages.length) return json(400, { error: "No valid messages were supplied." });

  try {
    const upstream = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: "openai/gpt-oss-20b",
        messages,
        temperature: 0.7,
        max_completion_tokens: 1024,
        stream: false
      })
    });

    const result = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      const message = result.error && result.error.message ? result.error.message : `AI provider error (${upstream.status}).`;
      return json(upstream.status, { error: message });
    }

    const reply = result.choices && result.choices[0] && result.choices[0].message && result.choices[0].message.content;
    if (typeof reply !== "string" || !reply.trim()) return json(502, { error: "The AI provider returned an empty response." });
    return json(200, { reply });
  } catch (error) {
    console.error("SENTRA backend error:", error);
    return json(502, { error: "Unable to reach the AI service. Please try again." });
  }
};

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json"
  };
}
function json(statusCode, data) {
  return { statusCode, headers: corsHeaders(), body: JSON.stringify(data) };
}
