
/* =====================================================
   SENTRA AI V1.0 — Image Generation Function
   Developed by AEQIRO Technologies

   Provider: Cloudflare Workers AI
   Model: FLUX.2 Klein 4B

   Security:
   - Server-side API credentials
   - Input validation
   - Request timeout
   - Provider error handling
   ===================================================== */

const MODEL = "@cf/black-forest-labs/flux-2-klein-4b";

const CLOUDFLARE_API =
    "https://api.cloudflare.com/client/v4/accounts/";

const REQUEST_TIMEOUT = 120000;
const MAX_PROMPT_LENGTH = 2000;

const json = (data, status = 200) =>
    new Response(JSON.stringify(data), {
        status,
        headers: {
            "Content-Type": "application/json",
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff"
        }
    });

/* ================= MAIN HANDLER ================= */

export default async (request) => {

    /* METHOD VALIDATION */

    if (request.method !== "POST") {
        return json(
            { error: "Method not allowed." },
            405
        );
    }

    /* REQUEST CONTENT TYPE */

    const contentType =
        request.headers.get("content-type") || "";

    if (!contentType.includes("application/json")) {
        return json(
            { error: "Content-Type must be application/json." },
            415
        );
    }

    try {

        /* SERVER CREDENTIALS */

        const accountId =
            process.env.CLOUDFLARE_ACCOUNT_ID;

        const apiToken =
            process.env.CLOUDFLARE_API_TOKEN;

        if (!accountId || !apiToken) {
            console.error(
                "Cloudflare credentials are missing."
            );

            return json(
                { error: "Image service is not configured." },
                500
            );
        }

        /* PARSE REQUEST */

        let body;

        try {
            body = await request.json();
        } catch {
            return json(
                { error: "Invalid request body." },
                400
            );
        }

        if (
            !body ||
            typeof body !== "object" ||
            Array.isArray(body)
        ) {
            return json(
                { error: "Invalid request." },
                400
            );
        }

        /* PROMPT VALIDATION */

        const prompt =
            typeof body.prompt === "string"
                ? body.prompt.trim()
                : "";

        if (
            !prompt ||
            prompt.length > MAX_PROMPT_LENGTH
        ) {
            return json(
                {
                    error:
                        "Enter a prompt between 1 and 2000 characters."
                },
                400
            );
        }

        /* DIMENSION VALIDATION */

        const width = Number(body.width ?? 1024);
        const height = Number(body.height ?? 1024);

        if (
            !Number.isInteger(width) ||
            !Number.isInteger(height) ||
            width < 256 ||
            width > 1024 ||
            height < 256 ||
            height > 1024
        ) {
            return json(
                {
                    error:
                        "Image dimensions must be between 256 and 1024."
                },
                400
            );
        }

        /* CLOUDFLARE REQUEST */

        const endpoint =
            CLOUDFLARE_API +
            encodeURIComponent(accountId) +
            "/ai/run/" +
            MODEL;

        const form = new FormData();

        form.append("prompt", prompt);
        form.append("width", String(width));
        form.append("height", String(height));

        const controller = new AbortController();

        const timeoutId = setTimeout(() => {
            controller.abort();
        }, REQUEST_TIMEOUT);

        let response;

        try {
            response = await fetch(endpoint, {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${apiToken}`
                },
                body: form,
                signal: controller.signal
            });

        } catch (error) {
            if (error.name === "AbortError") {
                return json(
                    {
                        error:
                            "Image generation timed out. Please try again."
                    },
                    504
                );
            }

            throw error;

        } finally {
            clearTimeout(timeoutId);
        }

        /* PROVIDER ERROR HANDLING */

        if (!response.ok) {

            const errorDetails =
                await response.text();

            console.error(
                "Cloudflare error:",
                response.status,
                errorDetails.slice(0, 1000)
            );

            return json(
                {
                    error:
                        "Image generation failed. Please try again later."
                },
                502
            );
        }

        /* PROVIDER RESPONSE */

        let result;

        try {
            result = await response.json();
        } catch {
            return json(
                {
                    error:
                        "Invalid response from the image provider."
                },
                502
            );
        }

        const image = result?.result?.image;

        if (
            result?.success !== true ||
            typeof image !== "string" ||
            !image.trim()
        ) {
            console.error(
                "Cloudflare returned no usable image:",
                JSON.stringify(result?.errors || [])
            );

            return json(
                {
                    error:
                        "The image provider returned no usable image."
                },
                502
            );
        }

        /* SUCCESS RESPONSE */

        return json({
            success: true,
            image: image,
            format: "base64"
        });

    } catch (error) {

        console.error(
            "SENTRA image generation error:",
            error
        );

        return json(
            {
                error:
                    "An unexpected image-generation error occurred."
            },
            500
        );
    }
};
