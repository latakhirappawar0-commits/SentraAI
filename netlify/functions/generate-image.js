
"use strict";

const MODEL = "@cf/black-forest-labs/flux-2-klein-4b";
const ALLOWED_ORIGIN = "https://sentr-ai.netlify.app";
const MAX_PROMPT_LENGTH = 2000;
const REQUEST_TIMEOUT = 120000;

exports.handler = async (event) => {
  const origin = event.headers?.origin || "";

  const headers = {
    "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin"
  };

  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 204, headers };
  }

  if (origin !== ALLOWED_ORIGIN) {
    return {
      statusCode: 403,
      headers,
      body: JSON.stringify({ error: "Origin not allowed." })
    };
  }

  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({ error: "Method not allowed." })
    };
  }

  const token = process.env.CLOUDFLARE_API_TOKEN;
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;

  if (!token || !accountId) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        error: "Image generation is not configured."
      })
    };
  }

  try {
    const body = JSON.parse(event.body || "{}");
    const prompt =
      typeof body.prompt === "string" ? body.prompt.trim() : "";

    if (!prompt || prompt.length > MAX_PROMPT_LENGTH) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({
          error: "Enter a prompt of up to 2000 characters."
        })
      };
    }

    const width = Number(body.width) || 1024;
    const height = Number(body.height) || 1024;

    if (
      !Number.isInteger(width) ||
      !Number.isInteger(height) ||
      width < 256 ||
      width > 1920 ||
      height < 256 ||
      height > 1920
    ) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({
          error: "Invalid image dimensions."
        })
      };
    }

    const form = new FormData();
    form.append("prompt", prompt);
    form.append("width", String(width));
    form.append("height", String(height));

    const controller = new AbortController();
    const timeout = setTimeout(
      () => controller.abort(),
      REQUEST_TIMEOUT
    );

    let response;

    try {
      response = await fetch(
        `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${MODEL}`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`
          },
          body: form,
          signal: controller.signal
        }
      );
    } finally {
      clearTimeout(timeout);
    }

    const contentType = response.headers.get("content-type") || "";

    if (!response.ok) {
      const errorText = await response.text();

      console.error("Cloudflare generation error:", errorText);

      return {
        statusCode: 502,
        headers,
        body: JSON.stringify({
          error: "The image provider could not generate your image."
        })
      };
    }

    // Cloudflare image responses may be returned as binary data.
    if (contentType.startsWith("image/")) {
      const imageBuffer = Buffer.from(await response.arrayBuffer());

      return {
        statusCode: 200,
        headers: {
          ...headers,
          "Content-Type": contentType
        },
        isBase64Encoded: true,
        body: imageBuffer.toString("base64")
      };
    }

    // Handle a JSON response containing a base64 image.
    const result = await response.json();
    const image = result?.result?.image;

    if (typeof image === "string" && image.length > 0) {
      return {
        statusCode: 200,
        headers: {
          ...headers,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          success: true,
          image
        })
      };
    }

    console.error("Unexpected Cloudflare response format.");

    return {
      statusCode: 502,
      headers,
      body: JSON.stringify({
        error: "Unexpected image response from the provider."
      })
    };

  } catch (error) {
    console.error("Image generation error:", error);

    return {
      statusCode: error.name === "AbortError" ? 504 : 500,
      headers,
      body: JSON.stringify({
        error: error.name === "AbortError"
          ? "Image generation timed out."
          : "Image generation failed."
      })
    };
  }
};
