
/* SENTRA AI V2 — Image Understanding Backend
   Developed by SENTRA Technologies
   Owner & Founder: Aarush Khandare

   Security:
   - Uses the existing GROQ_API_KEY environment variable.
   - Never exposes the API key to the browser.
   - Disabled by default.
   - Accepts JPEG, PNG and WebP images only.
   - Limits image size and question length.
*/

exports.handler = async (event) => {
    const headers = {
        "Content-Type": "application/json",
        "Cache-Control": "no-store"
    };

    const response = (statusCode, body) => ({
        statusCode,
        headers,
        body: JSON.stringify(body)
    });

    if (event.httpMethod === "OPTIONS") {
        return {
            statusCode: 204,
            headers,
            body: ""
        };
    }

    if (event.httpMethod !== "POST") {
        return response(405, {
            error: "Method not allowed."
        });
    }

    // Safety lock: disabled unless explicitly enabled.
    if (
        process.env.SENTRA_IMAGE_UNDERSTANDING_ENABLED !== "true"
    ) {
        return response(503, {
            error: "Image understanding is currently disabled."
        });
    }

    const apiKey = process.env.GROQ_API_KEY;

    if (!apiKey) {
        return response(500, {
            error: "The AI service is not configured."
        });
    }

    try {
        const body = JSON.parse(event.body || "{}");

        const question =
            typeof body.question === "string"
                ? body.question.trim()
                : "";

        const imageData =
            typeof body.image === "string"
                ? body.image
                : "";

        if (!question || question.length > 2000) {
            return response(400, {
                error: "Please enter a question of up to 2000 characters."
            });
        }

        const match = imageData.match(
            /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/
        );

        if (!match) {
            return response(400, {
                error: "Please provide a valid JPEG, PNG or WebP image."
            });
        }

        const mimeType = match[1];
        const base64Data = match[2];

        // Approximate decoded size; maximum 4 MB.
        const estimatedSize =
            Math.floor(base64Data.length * 3 / 4);

        if (
            estimatedSize <= 0 ||
            estimatedSize > 4 * 1024 * 1024
        ) {
            return response(413, {
                error: "Image must be smaller than 4 MB."
            });
        }

        const controller = new AbortController();
        const timeout = setTimeout(
            () => controller.abort(),
            30000
        );

        let groqResponse;

        try {
            groqResponse = await fetch(
                "https://api.groq.com/openai/v1/chat/completions",
                {
                    method: "POST",
                    headers: {
                        "Authorization": `Bearer ${apiKey}`,
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        model: "qwen/qwen3.8-27b",
                        messages: [
                            {
                                role: "system",
                                content:
                                    "You are SENTRA AI, developed by SENTRA Technologies. " +
                                    "Help users understand images accurately. " +
                                    "Answer clearly and naturally. " +
                                    "Do not invent details that cannot be seen."
                            },
                            {
                                role: "user",
                                content: [
                                    {
                                        type: "text",
                                        text: question
                                    },
                                    {
                                        type: "image_url",
                                        image_url: {
                                            url: imageData
                                        }
                                    }
                                ]
                            }
                        ],
                        temperature: 0.4,
                        max_completion_tokens: 1000
                    }),
                    signal: controller.signal
                }
            );
        } finally {
            clearTimeout(timeout);
        }

        if (!groqResponse.ok) {
            return response(502, {
                error: "The image analysis service could not complete your request."
            });
        }

        const result = await groqResponse.json();

        const reply =
            result.choices?.[0]?.message?.content;

        if (typeof reply !== "string" || !reply.trim()) {
            return response(502, {
                error: "The AI returned an empty response."
            });
        }

        return response(200, {
            success: true,
            reply: reply.trim()
        });

    } catch (error) {
        return response(500, {
            error: error.name === "AbortError"
                ? "The image analysis request timed out."
                : "Something went wrong while analysing the image."
        });
    }
};

