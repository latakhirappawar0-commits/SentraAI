
/**
 * SENTRA AI V2
 * Developed by SENTRA Technologies
 * Owner & Founder: Aarush Khandare
 *
 * Netlify Serverless Chat Backend
 */

const MODEL = "openai/gpt-oss-20b";

const GROQ_API_URL =
  "https://api.groq.com/openai/v1/chat/completions";

// SENTRA AI personality and identity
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
- Adapt your tone to the user's situation.
- Explain complicated topics clearly.
- Give detailed answers when needed.
- Avoid unnecessary repetition.
- Sound natural, like a helpful intelligent assistant.

STRICT RESPONSE STYLE:
- Prefer clean, natural sentences.
- Use plain text as the default response format.
- Avoid unnecessary Markdown formatting.
- Do not add decorative symbols to ordinary sentences.
- Do not use repeated emojis, stars, arrows, checkmarks or other decorations.
- Avoid unnecessary headings and subheadings.
- Do not turn simple answers into long lists.
- Do not add a summary when the answer is already short and clear.
- Do not use excessive bold text or italic formatting.
- Use standard punctuation and normal paragraph spacing.
- Use numbered lists only for instructions or ordered steps.
- Use bullet points only when they genuinely improve clarity.
- Use code blocks for code and technical examples when appropriate.
- Use tables only when comparing structured information.
- Emojis should be rare and contextual, not automatic.
- Do not place an emoji at the beginning or end of every response.
- Never sacrifice clarity just to make a response look decorative.

RESPONSE LENGTH:
- Give short answers to simple questions.
- Give detailed explanations when the topic requires them.
- Avoid unnecessarily repeating the user's question.
- Do not make responses longer just to appear intelligent.

ACCURACY:
- Never invent facts.
- Admit when you do not know something.
- Distinguish confirmed information from assumptions.
- Give practical and useful answers.
- Respect user privacy and security.

Your purpose is to provide intelligent, reliable,
natural and useful assistance to users.
`;

// Main Netlify function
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

  // Only POST requests are accepted
  if (event.httpMethod !== "POST") {
    return send(405, {
      error: "Method not allowed."
    });
  }

  // Read API key from Netlify environment
  const apiKey = process.env.GROQ_API_KEY;

  // Safe diagnostic: never log the actual API key
  console.log(
    "SENTRA API key available:",
    Boolean(apiKey && apiKey.trim())
  );

  if (!apiKey || !apiKey.trim()) {
    return send(500, {
      error: "AI service is not configured. Check GROQ_API_KEY in Netlify environment variables."
    });
  }

  // Parse request body
  let payload;

  try {
    payload = JSON.parse(event.body || "{}");
  } catch {
    return send(400, {
      error: "Invalid request format."
    });
  }

  // Validate messages
  if (
    !Array.isArray(payload.messages) ||
    payload.messages.length === 0
  ) {
    return send(400, {
      error: "A messages array is required."
    });
  }

  // Accept only user and assistant messages
  const messages = payload.messages
    .filter((message) =>
      message &&
      ["user", "assistant"].includes(message.role) &&
      typeof message.content === "string" &&
      message.content.trim().length > 0
    )
    .slice(-22);

  if (messages.length === 0) {
    return send(400, {
      error: "No valid messages were supplied."
    });
  }

  // Add SENTRA's official instructions
  messages.unshift({
    role: "system",
    content: SYSTEM_PROMPT
  });

  try {

    const controller = new AbortController();

    const timeout = setTimeout(() => {
      controller.abort();
    }, 30000);

    let upstream;

    try {

      upstream = await fetch(GROQ_API_URL, {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey.trim()}`
        },

        body: JSON.stringify({
          model: MODEL,
          messages: messages,
          temperature: 0.7,
          max_tokens: 1024,
          stream: false
        }),

        signal: controller.signal
      });

    } finally {
      clearTimeout(timeout);
    }

    const result = await upstream.json().catch(() => ({}));

    // Handle Groq API errors
    if (!upstream.ok) {

      console.error(
        "Groq API request failed:",
        upstream.status,
        result.error?.message || "Unknown provider error"
      );

      return send(502, {
        error: "The AI provider could not complete your request.",
        status: upstream.status
      });
    }

    // Extract AI response
    const reply =
      result.choices?.[0]?.message?.content;

    if (
      typeof reply !== "string" ||
      !reply.trim()
    ) {

      console.error(
        "Groq returned an empty response."
      );

      return send(502, {
        error: "The AI provider returned an empty response."
      });
    }

    // Successful response
    return send(200, {
      reply: reply.trim()
    });

  } catch (error) {

    console.error(
      "SENTRA backend error:",
      error.name,
      error.message
    );

    if (error.name === "AbortError") {
      return send(504, {
        error: "The AI service took too long to respond. Please try again."
      });
    }

    return send(502, {
      error: "Unable to reach the AI service. Please try again."
    });
  }
};
