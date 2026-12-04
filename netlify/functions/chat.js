
/**
 * SENTRA AI V2
 * Netlify serverless chat function
 * API key must remain in Netlify environment variables.
 */

const MODEL = "openai/gpt-oss-20b";
const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";

exports.handler = async (event) => {
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json"
  };

  const send = (statusCode, data) => ({
    statusCode,
    headers,
    body: JSON.stringify(data)
  });

  // Handle browser preflight requests
  if (event.httpMethod === "OPTIONS") {
    return {
      statusCode: 204,
      headers,
      body: ""
    };
  }

  if (event.httpMethod !== "POST") {
    return send(405, {
      error: "Method not allowed."
    });
  }

  // Read secret from Netlify environment
  const apiKey = process.env.GROQ_API_KEY;

  // Safe diagnostic: never log the actual key
  console.log(
    "SENTRA API key available:",
    Boolean(apiKey && apiKey.trim())
  );

  if (!apiKey || !apiKey.trim()) {
    return send(500, {
      error: "AI service is not configured. Check GROQ_API_KEY in Netlify environment variables."
    });
  }

  // Parse incoming request
  let payload;

  try {
    payload = JSON.parse(event.body || "{}");
  } catch {
    return send(400, {
      error: "Invalid request format."
    });
  }

  if (
    !Array.isArray(payload.messages) ||
    payload.messages.length === 0
  ) {
    return send(400, {
      error: "A messages array is required."
    });
  }

  // Validate and limit conversation history
  const allowedRoles = ["system", "user", "assistant"];

  const messages = payload.messages
    .filter((message) =>
      message &&
      allowedRoles.includes(message.role) &&
      typeof message.content === "string" &&
      message.content.trim().length > 0
    )
    .slice(-22);

  if (messages.length === 0) {
    return send(400, {
      error: "No valid messages were supplied."
    });
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(
      () => controller.abort(),
      30000
    );

    let upstream;

    try {
      upstream = await fetch(GROQ_API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey.trim()}`
        },
        body: JSON.stringify({
          model: MODEL,
          messages,
          temperature: 0.7,
          max_tokens: 1024,
          stream: false
        }),
        signal: controller.signal
      });
    } finally {
      clearTimeout(timeout);
    }

    const result = await upstream.json().catch(() => ({}));

    if (!upstream.ok) {
      console.error(
        "Groq API request failed:",
        upstream.status,
        result.error?.message || "Unknown provider error"
      );

      return send(502, {
        error: "The AI provider could not complete your request.",
        status: upstream.status
      });
    }

    const reply = result.choices?.[0]?.message?.content;

    if (typeof reply !== "string" || !reply.trim()) {
      console.error("Groq returned an empty response.");

      return send(502, {
        error: "The AI provider returned an empty response."
      });
    }

    return send(200, {
      reply: reply.trim()
    });

  } catch (error) {
    console.error(
      "SENTRA backend error:",
      error.name,
      error.message
    );

    if (error.name === "AbortError") {
      return send(504, {
        error: "The AI service took too long to respond. Please try again."
      });
    }

    return send(502, {
      error: "Unable to reach the AI service. Please try again."
    });
  }
};
