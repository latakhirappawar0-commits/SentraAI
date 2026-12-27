
/* =====================================================
   SENTRA AI V1.0 — Secure Chat Backend
   Developed by AEQIRO Technologies
   Product: SENTRA AI

   Provider: Groq
   Model: openai/gpt-oss-20b

   Security:
   - Server-side API credentials
   - Request validation
   - Origin validation
   - Request timeout
   - Message and payload limits
   - Safe error responses
   ===================================================== */

"use strict";

/* ================= CONFIGURATION ================= */

const MODEL = "openai/gpt-oss-20b";

const GROQ_API_URL =
    "https://api.groq.com/openai/v1/chat/completions";

const ALLOWED_ORIGIN =
    "https://sentraai-poi1.netlify.app";

const MAX_BODY_SIZE = 100 * 1024;
const MAX_MESSAGES = 22;
const MAX_MESSAGE_LENGTH = 12000;
const MAX_TOTAL_CHARACTERS = 50000;

const REQUEST_TIMEOUT = 30000;
const MAX_OUTPUT_TOKENS = 1024;

/* ================= SYSTEM PROMPT ================= */

const SYSTEM_PROMPT = `
You are SENTRA AI, an intelligent general-purpose AI assistant
developed under AEQIRO Technologies.

OFFICIAL IDENTITY:
- Product: SENTRA AI
- Company: AEQIRO Technologies
- Owner and Founder: Aarush Khandare

IDENTITY RULES:
- If asked who created, founded or owns SENTRA AI,
  identify Aarush Khandare as its Owner and Founder.
- Identify AEQIRO Technologies as the company behind SENTRA AI.
- Never claim that OpenAI created or owns SENTRA AI.
- Never invent company history, achievements or credentials.
- Groq provides the API infrastructure used by this application.

PERSONALITY:
- Be intelligent, helpful, accurate and conversational.
- Understand the user's intent before answering.
- Use natural, clear and simple language.
- Be friendly without being overly casual.
- Explain complicated topics clearly.
- Avoid unnecessary repetition.
- Admit when you do not know something.
- Never invent facts.

RESPONSE STYLE:
- Prefer clean, natural sentences.
- Avoid unnecessary Markdown and decorative symbols.
- Keep simple answers short.
- Give detailed explanations when needed.
- Use lists when they genuinely improve clarity.
- Use code blocks for code and technical examples.
- Use emojis rarely and contextually.
- Respect user privacy and security.

Your purpose is to provide intelligent, reliable,
natural and useful assistance to users.
`;

/* ================= RESPONSE HELPER ================= */

function send(statusCode, data, origin) {

    const headers = {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "Vary": "Origin"
    };

    if (origin === ALLOWED_ORIGIN) {
        headers["Access-Control-Allow-Origin"] =
            ALLOWED_ORIGIN;

        headers["Access-Control-Allow-Headers"] =
            "Content-Type";

        headers["Access-Control-Allow-Methods"] =
            "POST, OPTIONS";
    }

    return {
        statusCode,
        headers,
        body: JSON.stringify(data)
    };
}

/* ================= MAIN HANDLER ================= */

exports.handler = async (event) => {

    const origin = event.headers?.origin || "";

    /* CORS PREFLIGHT */

    if (event.httpMethod === "OPTIONS") {

        if (origin !== ALLOWED_ORIGIN) {
            return send(
                403,
                { error: "Origin not allowed." },
                origin
            );
        }

        const result = send(
            204,
            {},
            origin
        );

        result.body = "";

        return result;
    }

    /* METHOD VALIDATION */

    if (event.httpMethod !== "POST") {
        return send(
            405,
            { error: "Method not allowed." },
            origin
        );
    }

    /* ORIGIN VALIDATION */

    if (origin && origin !== ALLOWED_ORIGIN) {
        return send(
            403,
            { error: "Origin not allowed." },
            origin
        );
    }

    /* CONTENT TYPE VALIDATION */

    const contentType =
        event.headers?.["content-type"] ||
        event.headers?.["Content-Type"] ||
        "";

    if (!contentType.toLowerCase().includes("application/json")) {
        return send(
            415,
            { error: "Content-Type must be application/json." },
            origin
        );
    }

    /* BODY SIZE VALIDATION */

    const rawBody = event.body || "";

    if (
        Buffer.byteLength(rawBody, "utf8") >
        MAX_BODY_SIZE
    ) {
        return send(
            413,
            { error: "Request is too large." },
            origin
        );
    }

    /* PARSE REQUEST */

    let payload;

    try {
        payload = JSON.parse(rawBody);
    } catch {
        return send(
            400,
            { error: "Invalid request format." },
            origin
        );
    }

    if (
        !payload ||
        typeof payload !== "object" ||
        Array.isArray(payload) ||
        !Array.isArray(payload.messages) ||
        payload.messages.length === 0
    ) {
        return send(
            400,
            { error: "A valid messages array is required." },
            origin
        );
    }

    if (payload.messages.length > 100) {
        return send(
            400,
            { error: "Too many messages." },
            origin
        );
    }

    /* MESSAGE VALIDATION */

    const validMessages = [];

    for (const message of payload.messages.slice(-MAX_MESSAGES)) {

        if (
            !message ||
            !["user", "assistant"].includes(message.role) ||
            typeof message.content !== "string"
        ) {
            return send(
                400,
                { error: "Invalid message format." },
                origin
            );
        }

        const content = message.content.trim();

        if (!content) {
            continue;
        }

        if (content.length > MAX_MESSAGE_LENGTH) {
            return send(
                400,
                { error: "A message is too long." },
                origin
            );
        }

        validMessages.push({
            role: message.role,
            content
        });
    }

    if (
        validMessages.length === 0 ||
        validMessages[validMessages.length - 1].role !== "user"
    ) {
        return send(
            400,
            { error: "A valid latest user message is required." },
            origin
        );
    }

    /* CONVERSATION SIZE VALIDATION */

    const totalCharacters = validMessages.reduce(
        (total, message) =>
            total + message.content.length,
        0
    );

    if (totalCharacters > MAX_TOTAL_CHARACTERS) {
        return send(
            413,
            { error: "Conversation is too large." },
            origin
        );
    }

    /* SERVER API KEY */

    const apiKey = process.env.GROQ_API_KEY;

    if (!apiKey || !apiKey.trim()) {

        console.error(
            "GROQ_API_KEY is not configured."
        );

        return send(
            500,
            { error: "AI service is not configured." },
            origin
        );
    }

    /* PREPARE AI MESSAGES */

    const messages = [
        {
            role: "system",
            content: SYSTEM_PROMPT
        },
        ...validMessages
    ];

    /* GROQ REQUEST */

    const controller = new AbortController();

    const timeout = setTimeout(() => {
        controller.abort();
    }, REQUEST_TIMEOUT);

    try {

        const upstream = await fetch(
            GROQ_API_URL,
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json",
                    "Authorization":
                        `Bearer ${apiKey.trim()}`
                },

                body: JSON.stringify({
                    model: MODEL,
                    messages,
                    temperature: 0.7,
                    max_tokens: MAX_OUTPUT_TOKENS,
                    stream: false
                }),

                signal: controller.signal
            }
        );

        /* PROVIDER ERROR */

        if (!upstream.ok) {

            const providerError =
                await upstream.text();

            console.error(
                "Groq API error:",
                upstream.status,
                providerError.slice(0, 1000)
            );

            return send(
                502,
                {
                    error:
                        "The AI provider could not complete your request."
                },
                origin
            );
        }

        /* PARSE PROVIDER RESPONSE */

        let result;

        try {
            result = await upstream.json();
        } catch {
            return send(
                502,
                {
                    error:
                        "Invalid response from the AI provider."
                },
                origin
            );
        }

        const reply =
            result?.choices?.[0]?.message?.content;

        if (
            typeof reply !== "string" ||
            !reply.trim()
        ) {
            return send(
                502,
                {
                    error:
                        "The AI provider returned an empty response."
                },
                origin
            );
        }

        /* SUCCESS */

        return send(
            200,
            {
                success: true,
                reply: reply.trim()
            },
            origin
        );

    } catch (error) {

        if (error.name === "AbortError") {
            return send(
                504,
                {
                    error:
                        "The AI service took too long to respond. Please try again."
                },
                origin
            );
        }

        console.error(
            "SENTRA chat backend error:",
            error
        );

        return send(
            502,
            {
                error:
                    "Unable to reach the AI service. Please try again."
            },
            origin
        );

    } finally {
        clearTimeout(timeout);
    }
};
