
/**
 * SENTRA AI V2
 * Developed by SENTRA Technologies
 * Owner & Founder: Aarush Khandare
 *
 * Secure Netlify Serverless Chat Backend
 */

const MODEL = "openai/gpt-oss-20b";

const GROQ_API_URL =
  "https://api.groq.com/openai/v1/chat/completions";

const ALLOWED_ORIGIN =
  "https://sentraai-poi1.netlify.app";

const MAX_BODY_SIZE = 100 * 1024;
const MAX_MESSAGES = 22;
const MAX_MESSAGE_LENGTH = 12000;
const MAX_TOTAL_CHARACTERS = 50000;

const SYSTEM_PROMPT = `
You are SENTRA AI, an intelligent general-purpose AI assistant
developed by SENTRA Technologies.

OFFICIAL IDENTITY:
- Product: SENTRA AI
- Company: SENTRA Technologies
- Owner and Founder: Aarush Khandare

IDENTITY RULES:
- If asked who created, founded or owns SENTRA AI,
  identify Aarush Khandare as its Owner and Founder.
- Identify SENTRA Technologies as the company behind the product.
- Never claim that OpenAI created or owns SENTRA AI.
- Never invent company history, achievements or credentials.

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

exports.handler = async (event) => {
  const origin = event.headers?.origin || "";

  const headers = {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    "Vary": "Origin"
  };

  if (origin === ALLOWED_ORIGIN) {
    headers["Access-Control-Allow-Origin"] = ALLOWED_ORIGIN;
    headers["Access-Control-Allow-Headers"] = "Content-Type";
    headers["Access-Control-Allow-Methods"] = "POST, OPTIONS";
  }

  const send = (statusCode, data) => ({
    statusCode,
    headers,
    body: JSON.stringify(data)
  });

  if (event.httpMethod === "OPTIONS") {
    if (origin !== ALLOWED_ORIGIN) {
      return send(403, {
        error: "Origin not allowed."
      });
    }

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

  if (origin && origin !== ALLOWED_ORIGIN) {
    return send(403, {
      error: "Origin not allowed."
    });
  }

  // Check request size before parsing.
  const body = event.body || "";

  if (Buffer.byteLength(body, "utf8") > MAX_BODY_SIZE) {
    return send(413, {
      error: "Request is too large."
    });
  }

  // Parse request.
  let payload;

  try {
    payload = JSON.parse(body);
  } catch {
    return send(400, {
      error: "Invalid request format."
    });
  }

  if (
    !payload ||
    !Array.isArray(payload.messages) ||
    payload.messages.length === 0
  ) {
    return send(400, {
      error: "A messages array is required."
    });
  }

  if (payload.messages.length > 100) {
    return send(400, {
      error: "Too many messages."
    });
  }

  // Validate and retain only supported messages.
  const validMessages = [];

  for (const message of payload.messages.slice(-MAX_MESSAGES)) {
    if (
      !message ||
      !["user", "assistant"].includes(message.role) ||
      typeof message.content !== "string"
    ) {
      continue;
    }

    const content = message.content.trim();

    if (!content) continue;

    if (content.length > MAX_MESSAGE_LENGTH) {
      return send(400, {
        error: "A message is too long."
      });
    }

    validMessages.push({
      role: message.role,
      content
    });
  }

  if (validMessages.length === 0) {
    return send(400, {
      error: "No valid messages were supplied."
    });
  }

  const totalCharacters = validMessages.reduce(
    (total, message) => total + message.content.length,
    0
  );

  if (totalCharacters > MAX_TOTAL_CHARACTERS) {
    return send(413, {
      error: "Conversation is too large."
    });
  }

  const apiKey = process.env.GROQ_API_KEY;

  if (!apiKey || !apiKey.trim()) {
    return send(500, {
      error: "AI service is not configured."
    });
  }

  const messages = [
    {
      role: "system",
      content: SYSTEM_PROMPT
    },
    ...validMessages
  ];

  const controller = new AbortController();

  const timeout = setTimeout(() => {
    controller.abort();
  }, 30000);

  try {
    const upstream = await fetch(GROQ_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey.trim()}`
      },
      body: JSON.stringify({
        model: MODEL,
        messages,
        temperature: 0.7,
        max_tokens: 1024,
        stream: false
      }),
      signal: controller.signal
    });

    if (!upstream.ok) {
      return send(502, {
        error: "The AI provider could not complete your request."
      });
    }

    const result = await upstream.json();

    const reply =
      result.choices?.[0]?.message?.content;

    if (
      typeof reply !== "string" ||
      !reply.trim()
    ) {
      return send(502, {
        error: "The AI provider returned an empty response."
      });
    }

    return send(200, {
      reply: reply.trim()
    });

  } catch (error) {
    if (error.name === "AbortError") {
      return send(504, {
        error: "The AI service took too long to respond. Please try again."
      });
    }

    return send(502, {
      error: "Unable to reach the AI service. Please try again."
    });

  } finally {
    clearTimeout(timeout);
  }
};
