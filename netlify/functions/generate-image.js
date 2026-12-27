
"use strict";

const MODEL = "qwen/qwen3.8-27b";
const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";
const ALLOWED_ORIGIN = "https://sentr-ai.netlify.app";

const MAX_BODY_SIZE = 6 * 1024 * 1024;
const MAX_IMAGE_SIZE = 4 * 1024 * 1024;
const REQUEST_TIMEOUT = 30000;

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

  if (
    !event.body ||
    Buffer.byteLength(event.body, "utf8") > MAX_BODY_SIZE
  ) {
    return response(413, { error: "Request body too large" }, origin);
  }

  if (process.env.SENTRA_IMAGE_UNDERSTANDING_ENABLED !== "true") {
    return response(503, {
      error: "Image understanding is currently disabled"
    }, origin);
  }

  const apiKey = process.env.GROQ_API_KEY;

  if (!apiKey) {
    return response(500, { error: "Image service is not configured" }, origin);
  }

  let body;

  try {
    body = JSON.parse(event.body);
  } catch {
    return response(400, { error: "Invalid JSON body" }, origin);
  }

  const { image, question } = body;

  if (typeof image !== "string" || typeof question !== "string" || !question.trim()) {
    return response(400, { error: "Image and question are required" }, origin);
  }

  const match = image.match(
    /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/
  );

  if (!match) {
    return response(400, { error: "Unsupported image format" }, origin);
  }

  const imageBuffer = Buffer.from(match[2], "base64");

  if (
    imageBuffer.length === 0 ||
    imageBuffer.length > MAX_IMAGE_SIZE ||
    imageBuffer.toString("base64") !== match[2]
  ) {
    return response(400, { error: "Invalid or oversized image" }, origin);
  }

  const signatures = {
    png: "89504e470d0a1a0a",
    jpeg: "ffd8ff",
    webp: "52494646"
  };

  const signature = imageBuffer.subarray(
    0,
    match[1] === "png" ? 8 : 3
  ).toString("hex");

  if (
    match[1] === "png" && signature !== signatures.png ||
    match[1] === "jpeg" && signature !== signatures.jpeg ||
    match[1] === "webp" &&
      (signature !== signatures.webp ||
       imageBuffer.subarray(8, 12).toString() !== "WEBP")
  ) {
    return response(400, { error: "Image data is invalid" }, origin);
  }

  if (question.length > 2000) {
    return response(400, { error: "Question is too long" }, origin);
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
          {
            role: "user",
            content: [
              { type: "text", text: question.trim() },
              {
                type: "image_url",
                image_url: { url: image }
              }
            ]
          }
        ],
        max_tokens: 1024
      }),
      signal: controller.signal
    });

    const data = await upstream.json();

    if (!upstream.ok) {
      console.error("Groq image understanding error:", data);
      return response(502, { error: "Image provider request failed" }, origin);
    }

    const reply = data.choices?.[0]?.message?.content;

    if (typeof reply !== "string" || !reply.trim()) {
      return response(502, { error: "AI returned an empty response" }, origin);
    }

    return response(200, {
      success: true,
      reply: reply.trim()
    }, origin);

  } catch (error) {
    console.error("Image understanding error:", error);

    return response(
      error.name === "AbortError" ? 504 : 500,
      {
        error: error.name === "AbortError"
          ? "Image request timed out"
          : "Unable to understand image"
      },
      origin
    );

  } finally {
    clearTimeout(timeout);
  }
};
