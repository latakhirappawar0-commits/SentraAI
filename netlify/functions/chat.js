
"use strict";

const MODEL = "openai/gpt-oss-20b";
const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";
const ALLOWED_ORIGIN = "https://sentr-ai.netlify.app";

const MAX_BODY_SIZE = 100 * 1024;
const MAX_MESSAGES = 22;
const MAX_MESSAGE_LENGTH = 12000;
const MAX_TOTAL_LENGTH = 50000;
const REQUEST_TIMEOUT = 30000;

const SYSTEM_PROMPT = `
You are SENTRA AI, an AI assistant developed by AEQIRO Technologies.
Be helpful, accurate, clear, and respectful.
Do not claim to have capabilities you do not have.
`;

function headers(origin = ALLOWED_ORIGIN) {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json",
    "Vary": "Origin"
  };
}

function response(statusCode, data, origin = ALLOWED_ORIGIN) {
  return {
    statusCode,
    headers: headers(origin),
    body: JSON.stringify(data)
  };
}

exports.handler = async (event) => {
  const origin = event.headers?.origin || event.headers?.Origin;

  if (origin !== ALLOWED_ORIGIN) {
    return {
      statusCode: 403,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Origin not allowed" })
    };
  }

  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 204, headers: headers(origin), body: "" };
  }

  if (event.httpMethod !== "POST") {
    return response(405, { error: "Method not allowed" }, origin);
  }

  if (!event.headers?.["content-type"]?.includes("application/json")) {
    return response(415, { error: "Content-Type must be application/json" }, origin);
  }

  if (!event.body || Buffer.byteLength(event.body, "utf8") > MAX_BODY_SIZE) {
    return response(413, { error: "Request body too large" }, origin);
  }

  const apiKey = process.env.GROQ_API_KEY;

  if (!apiKey) {
    return response(500, { error: "Server API key is not configured" }, origin);
  }

  let body;

  try {
    body = JSON.parse(event.body);
  } catch {
    return response(400, { error: "Invalid JSON body" }, origin);
  }

  if (!Array.isArray(body.messages) || body.messages.length === 0) {
    return response(400, { error: "Messages are required" }, origin);
  }

  if (body.messages.length > 100) {
    return response(400, { error: "Too many messages" }, origin);
  }

  const messages = body.messages.slice(-MAX_MESSAGES);
  let totalLength = 0;

  for (const message of messages) {
    if (
      !message ||
      !["user", "assistant"].includes(message.role) ||
      typeof message.content !== "string" ||
      !message.content.trim() ||
      message.content.length > MAX_MESSAGE_LENGTH
    ) {
      return response(400, { error: "Invalid message format" }, origin);
    }

    totalLength += message.content.length;
  }

  if (totalLength > MAX_TOTAL_LENGTH) {
    return response(413, { error: "Conversation is too large" }, origin);
  }

  if (messages[messages.length - 1].role !== "user") {
    return response(400, { error: "Latest message must be from the user" }, origin);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);

  try {
    const upstream = await fetch(GROQ_API_URL, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          ...messages
        ],
        temperature: 0.7,
        max_tokens: 1024,
        stream: false
      }),
      signal: controller.signal
    });

    const data = await upstream.json();

    if (!upstream.ok) {
      console.error("Groq API error:", data);
      return response(502, { error: "AI provider request failed" }, origin);
    }

    const reply = data.choices?.[0]?.message?.content;

    if (typeof reply !== "string" || !reply.trim()) {
      return response(502, { error: "AI returned an empty response" }, origin);
    }

    return response(200, { success: true, reply: reply.trim() }, origin);

  } catch (error) {
    console.error("Chat function error:", error);

    return response(
      error.name === "AbortError" ? 504 : 500,
      {
        error: error.name === "AbortError"
          ? "AI request timed out"
          : "Unable to process your request"
      },
      origin
    );

  } finally {
    clearTimeout(timeout);
  }
};
