
/**
 * SENTRA AI V2
 * Developed by SENTRA Technologies
 * Owner & Founder: Aarush Khandare
 *
 * Netlify Image Generation Backend
 * Powered by Cloudflare Workers AI
 */

const MODEL = "@cf/black-forest-labs/flux-2-klein-4b";

const CLOUDFLARE_API_URL =
  "https://api.cloudflare.com/client/v4/accounts";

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

  // Browser preflight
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

  // Read credentials securely from Netlify
  const apiToken = process.env.CLOUDFLARE_API_TOKEN;
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;

  if (!apiToken || !accountId) {
    return send(500, {
      error: "Image generation is not configured."
    });
  }

  // Parse request
  let payload;

  try {
    payload = JSON.parse(event.body || "{}");
  } catch {
    return send(400, {
      error: "Invalid request format."
    });
  }

  // Validate prompt
  if (
    typeof payload.prompt !== "string" ||
    !payload.prompt.trim()
  ) {
    return send(400, {
      error: "Please enter an image description."
    });
  }

  const prompt = payload.prompt.trim();

  if (prompt.length > 2000) {
    return send(400, {
      error: "Image description must be under 2000 characters."
    });
  }

  try {

    // Cloudflare requires multipart form data
    const form = new FormData();

    form.append("prompt", prompt);
    form.append("width", "1024");
    form.append("height", "1024");

    const controller = new AbortController();

    const timeout = setTimeout(() => {
      controller.abort();
    }, 120000);

    let upstream;

    try {

      upstream = await fetch(
        `${CLOUDFLARE_API_URL}/${accountId}/ai/run/${MODEL}`,
        {
          method: "POST",

          headers: {
            "Authorization": `Bearer ${apiToken.trim()}`
          },

          body: form,
          signal: controller.signal
        }
      );

    } finally {
      clearTimeout(timeout);
    }

    // Read provider response
    const result = await upstream.json().catch(() => ({}));

    if (!upstream.ok) {

      console.error(
        "Cloudflare image request failed:",
        upstream.status
      );

      return send(502, {
        error: "Cloudflare could not generate the image.",
        status: upstream.status
      });
    }

    // Extract generated image
    const image = result.result?.image;

    if (
      typeof image !== "string" ||
      !image.length
    ) {
      console.error(
        "Cloudflare returned no image."
      );

      return send(502, {
        error: "The image provider returned no image."
      });
    }

    return send(200, {
      success: true,
      image: `data:image/png;base64,${image}`,
      model: MODEL
    });

  } catch (error) {

    console.error(
      "SENTRA image backend error:",
      error.name
    );

    if (error.name === "AbortError") {
      return send(504, {
        error: "Image generation timed out. Please try again."
      });
    }

    return send(502, {
      error: "Unable to connect to the image generation service."
    });
  }
};

