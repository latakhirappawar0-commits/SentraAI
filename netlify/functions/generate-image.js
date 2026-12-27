
const MODEL = "@cf/black-forest-labs/flux-2-klein-4b";

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store"
    }
  });

export default async (request) => {
  if (request.method !== "POST") {
    return json({ error: "Method not allowed." }, 405);
  }

  try {
    // Read server-side credentials.
    const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
    const apiToken = process.env.CLOUDFLARE_API_TOKEN;

    if (!accountId || !apiToken) {
      return json({
        error: "Image service is not configured."
      }, 500);
    }

    // Parse request.
    let body;

    try {
      body = await request.json();
    } catch {
      return json({ error: "Invalid request body." }, 400);
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return json({ error: "Invalid request." }, 400);
    }

    const prompt =
      typeof body.prompt === "string"
        ? body.prompt.trim()
        : "";

    if (!prompt || prompt.length > 2000) {
      return json({
        error: "Enter a prompt between 1 and 2000 characters."
      }, 400);
    }

    // Validate dimensions supported by this model.
    const width = Number(body.width ?? 1024);
    const height = Number(body.height ?? 1024);

    if (
      !Number.isInteger(width) ||
      !Number.isInteger(height) ||
      width < 256 ||
      width > 1920 ||
      height < 256 ||
      height > 1920
    ) {
      return json({
        error: "Image dimensions must be between 256 and 1920."
      }, 400);
    }

    // FLUX.2 Klein 4B requires multipart form data.
    const form = new FormData();

    form.append("prompt", prompt);
    form.append("width", String(width));
    form.append("height", String(height));

    const endpoint =
      `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/${MODEL}`;

    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiToken}`
      },
      body: form
    });

    // Handle Cloudflare errors.
    if (!response.ok) {
      const errorDetails = await response.text();

      console.error(
        "Cloudflare image generation failed:",
        response.status,
        errorDetails.slice(0, 1500)
      );

      return json({
        error: "Image generation failed. Please try again later."
      }, 502);
    }

    // Parse provider response.
    let result;

    try {
      result = await response.json();
    } catch {
      return json({
        error: "Invalid response from the image provider."
      }, 502);
    }

    const image = result?.result?.image;

    if (
      result?.success !== true ||
      typeof image !== "string" ||
      image.length === 0
    ) {
      console.error(
        "Cloudflare returned no usable image:",
        JSON.stringify(result?.errors || [])
      );

      return json({
        error: "The image provider returned no image."
      }, 502);
    }

    // Return Base64 for js/api.js.
    return json({
      success: true,
      image,
      format: "base64"
    });

  } catch (error) {
    console.error("Image function error:", error);

    return json({
      error: "An unexpected image-generation error occurred."
    }, 500);
  }
};
