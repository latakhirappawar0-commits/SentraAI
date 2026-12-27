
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
    return json({ error: "Method not allowed" }, 405);
  }

  try {
    const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
    const apiToken = process.env.CLOUDFLARE_API_TOKEN;

    if (!accountId || !apiToken) {
      return json({ error: "Image service is not configured" }, 500);
    }

    const body = await request.json();

    const prompt =
      typeof body.prompt === "string"
        ? body.prompt.trim()
        : "";

    if (!prompt || prompt.length > 2000) {
      return json({
        error: "Enter a prompt between 1 and 2000 characters."
      }, 400);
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
      return json({ error: "Invalid image dimensions." }, 400);
    }

    const form = new FormData();
    form.append("prompt", prompt);
    form.append("width", String(width));
    form.append("height", String(height));

    const response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${MODEL}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiToken}`
        },
        body: form
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Cloudflare image error:", response.status, errorText);

      return json({
        error: "Image generation failed. Please try again later."
      }, 502);
    }

    const result = await response.json();

    if (!result.success || !result.result?.image) {
      return json({
        error: "The image provider returned no image."
      }, 502);
    }

    return json({
      success: true,
      image: result.result.image,
      format: "base64"
    });

  } catch (error) {
    console.error("Image function error:", error);

    return json({
      error: "An unexpected image-generation error occurred."
    }, 500);
  }
};
