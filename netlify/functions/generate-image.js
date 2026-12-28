
"use strict";

/* =====================================================
   SENTRA AI V1.0 — Image Generation Function
   Developed by AEQIRO Technologies
   Provider: Cloudflare Workers AI
   Model: FLUX.2 Klein 4B
===================================================== */

const MODEL = "@cf/black-forest-labs/flux-2-klein-4b";

const ALLOWED_ORIGIN = "https://sentr-ai.netlify.app";

const MAX_PROMPT_LENGTH = 2000;
const REQUEST_TIMEOUT = 120000;

const HEADERS = {
  "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
  "Vary": "Origin"
};

/* ================= RESPONSE HELPER ================= */

function jsonResponse(statusCode, data) {
  return {
    statusCode,
    headers: HEADERS,
    body: JSON.stringify(data)
  };
}

/* ================= MAIN HANDLER ================= */

exports.handler = async (event) => {

  const origin = event.headers?.origin || "";

  // CORS preflight
  if (event.httpMethod === "OPTIONS") {
    return {
      statusCode: 204,
      headers: HEADERS,
      body: ""
    };
  }

  // Origin validation
  if (origin !== ALLOWED_ORIGIN) {
    return jsonResponse(403, {
      error: "Origin not allowed."
    });
  }

  // Method validation
  if (event.httpMethod !== "POST") {
    return jsonResponse(405, {
      error: "Method not allowed."
    });
  }

  // Environment configuration
  const token = process.env.CLOUDFLARE_API_TOKEN;
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;

  if (!token || !accountId) {
    return jsonResponse(500, {
      error: "Image generation is not configured."
    });
  }

  let controller;
  let timeoutId;

  try {

    /* ================= INPUT VALIDATION ================= */

    const body = JSON.parse(event.body || "{}");

    const prompt =
      typeof body.prompt === "string"
        ? body.prompt.trim()
        : "";

    if (!prompt || prompt.length > MAX_PROMPT_LENGTH) {
      return jsonResponse(400, {
        error: "Enter a prompt of up to 2000 characters."
      });
    }

    const width = Number(body.width || 1024);
    const height = Number(body.height || 1024);

    if (
      !Number.isInteger(width) ||
      !Number.isInteger(height) ||
      width < 256 ||
      width > 1920 ||
      height < 256 ||
      height > 1920
    ) {
      return jsonResponse(400, {
        error: "Invalid image dimensions."
      });
    }

    /* ================= CLOUDFLARE REQUEST ================= */

    const form = new FormData();

    form.append("prompt", prompt);
    form.append("width", String(width));
    form.append("height", String(height));

    controller = new AbortController();

    timeoutId = setTimeout(() => {
      controller.abort();
    }, REQUEST_TIMEOUT);

    const apiUrl =
      `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${MODEL}`;

    const response = await fetch(apiUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`
      },
      body: form,
      signal: controller.signal
    });

    /* ================= PROVIDER ERROR ================= */

    if (!response.ok) {

      const errorText = await response.text();

      console.error(
        "Cloudflare generation error:",
        response.status,
        errorText.slice(0, 2000)
      );

      return jsonResponse(502, {
        error: "The image provider could not generate your image."
      });
    }

    const contentType =
      response.headers.get("content-type") || "";

    /* ================= BINARY IMAGE RESPONSE ================= */

    if (contentType.toLowerCase().startsWith("image/")) {

      const imageBuffer = Buffer.from(
        await response.arrayBuffer()
      );

      if (!imageBuffer.length) {
        return jsonResponse(502, {
          error: "The image provider returned an empty image."
        });
      }

      // Netlify requires Base64 encoding for binary responses.
      return {
        statusCode: 200,
        headers: {
          ...HEADERS,
          "Content-Type": contentType
        },
        isBase64Encoded: true,
        body: imageBuffer.toString("base64")
      };
    }

    /* ================= JSON IMAGE RESPONSE ================= */

    let result;

    try {
      result = await response.json();
    } catch {
      return jsonResponse(502, {
        error: "Invalid response from the image provider."
      });
    }

    const image = result?.result?.image;

    if (
      typeof image === "string" &&
      image.trim().length > 0
    ) {
      return jsonResponse(200, {
        success: true,
        image: image.trim()
      });
    }

    console.error(
      "Unexpected Cloudflare response format."
    );

    return jsonResponse(502, {
      error: "Unexpected image response from the provider."
    });

  } catch (error) {

    console.error(
      "Image generation error:",
      error
    );

    if (error.name === "AbortError") {
      return jsonResponse(504, {
        error: "Image generation timed out. Please try again."
      });
    }

    if (error instanceof SyntaxError) {
      return jsonResponse(400, {
        error: "Invalid request data."
      });
    }

    return jsonResponse(500, {
      error: "Image generation failed. Please try again."
    });

  } finally {

    if (timeoutId) {
      clearTimeout(timeoutId);
    }

  }
};
