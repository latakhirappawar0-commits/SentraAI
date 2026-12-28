
/* =====================================================
   SENTRA AI V1.0 — Secure API Client
   Developed by AEQIRO Technologies
   Product: SENTRA AI

   Features:
   - AI chat
   - AI image generation
   - AI image understanding

   Security:
   - No API keys stored in frontend.
   - Requests handled through Netlify Functions.
   - Request timeouts.
   - Input validation.
   - Response validation.
===================================================== */

(function () {
    "use strict";

    /* ================= ENDPOINTS ================= */

    const CHAT_ENDPOINT =
        "/.netlify/functions/chat";

    const IMAGE_ENDPOINT =
        "/.netlify/functions/generate-image";

    const UNDERSTAND_IMAGE_ENDPOINT =
        "/.netlify/functions/understand-image";

    /* ================= CONFIGURATION ================= */

    const REQUEST_TIMEOUT = 120000;
    const MAX_CHAT_MESSAGES = 50;
    const MAX_PROMPT_LENGTH = 2000;
    const MAX_IMAGE_DATA_LENGTH = 6 * 1024 * 1024;

    /* ================= REQUEST HANDLER ================= */

    async function request(
        endpoint,
        payload,
        timeout = REQUEST_TIMEOUT
    ) {
        const controller = new AbortController();

        const timeoutId = setTimeout(
            () => controller.abort(),
            timeout
        );

        try {
            const response = await fetch(endpoint, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Accept": "application/json, image/*"
                },
                body: JSON.stringify(payload),
                signal: controller.signal
            });

            return await handleResponse(response);

        } catch (error) {
            if (error.name === "AbortError") {
                throw new Error(
                    "Request timed out. Please try again."
                );
            }

            if (error instanceof TypeError) {
                throw new Error(
                    "Unable to connect to SENTRA AI. Check your internet connection."
                );
            }

            throw error;

        } finally {
            clearTimeout(timeoutId);
        }
    }

    /* ================= RESPONSE HANDLER ================= */

    async function handleResponse(response) {
        const contentType =
            response.headers.get("content-type") || "";

        if (!response.ok) {
            let message =
                "Something went wrong. Please try again.";

            try {
                const data = await response.json();

                if (typeof data.error === "string") {
                    message = data.error;
                }
            } catch {
                // Use default error.
            }

            throw new Error(message);
        }

        // Handle binary image responses.
        if (contentType.startsWith("image/")) {
            const blob = await response.blob();

            if (!blob.size) {
                throw new Error(
                    "The server returned an empty image."
                );
            }

            return {
                image: await blobToDataURL(blob)
            };
        }

        let data;

        try {
            data = await response.json();
        } catch {
            throw new Error(
                "Invalid response from SENTRA server."
            );
        }

        if (!data || typeof data !== "object") {
            throw new Error(
                "Invalid server response."
            );
        }

        return data;
    }

    /* ================= BLOB TO DATA URL ================= */

    function blobToDataURL(blob) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();

            reader.onload = () => {
                resolve(reader.result);
            };

            reader.onerror = () => {
                reject(
                    new Error(
                        "Unable to read generated image."
                    )
                );
            };

            reader.readAsDataURL(blob);
        });
    }

    /* ================= CHAT VALIDATION ================= */

    function validateMessages(messages) {
        if (
            !Array.isArray(messages) ||
            messages.length === 0
        ) {
            throw new Error(
                "Please enter a message."
            );
        }

        if (messages.length > MAX_CHAT_MESSAGES) {
            throw new Error(
                "Too many messages in this conversation."
            );
        }

        const validMessages = messages.map(message => {
            if (
                !message ||
                !["user", "assistant"].includes(message.role) ||
                typeof message.content !== "string" ||
                !message.content.trim()
            ) {
                throw new Error(
                    "Invalid conversation message."
                );
            }

            if (message.content.length > 12000) {
                throw new Error(
                    "A conversation message is too long."
                );
            }

            return {
                role: message.role,
                content: message.content.trim()
            };
        });

        if (
            validMessages[validMessages.length - 1].role !== "user"
        ) {
            throw new Error(
                "The latest message must be from the user."
            );
        }

        return validMessages;
    }

    /* ================= AI CHAT ================= */

    async function sendMessage(messages) {
        const validMessages =
            validateMessages(messages);

        const data = await request(
            CHAT_ENDPOINT,
            {
                messages: validMessages
            }
        );

        if (
            typeof data.reply !== "string" ||
            !data.reply.trim()
        ) {
            throw new Error(
                "The AI returned an invalid response."
            );
        }

        return data.reply.trim();
    }

    /* ================= IMAGE GENERATION ================= */

    async function generateImage(prompt, options = {}) {
        if (
            typeof prompt !== "string" ||
            !prompt.trim()
        ) {
            throw new Error(
                "Please enter an image description."
            );
        }

        const cleanPrompt = prompt.trim();

        if (cleanPrompt.length > MAX_PROMPT_LENGTH) {
            throw new Error(
                "Image description is too long."
            );
        }

        const width = Number(options.width || 1024);
        const height = Number(options.height || 1024);

        if (
            !Number.isInteger(width) ||
            !Number.isInteger(height) ||
            width < 256 ||
            height < 256 ||
            width > 1024 ||
            height > 1024
        ) {
            throw new Error(
                "Invalid image dimensions."
            );
        }

        const data = await request(
            IMAGE_ENDPOINT,
            {
                prompt: cleanPrompt,
                width,
                height
            },
            REQUEST_TIMEOUT
        );

        if (
            typeof data.image !== "string" ||
            !data.image.trim()
        ) {
            throw new Error(
                "The server returned an invalid image."
            );
        }

        const image = data.image.trim();

        // Complete image data URL.
        if (image.startsWith("data:image/")) {
            return image;
        }

        // Raw Base64 image.
        if (/^[A-Za-z0-9+/]+={0,2}$/.test(image)) {
            return (
                "data:image/png;base64," + image
            );
        }

        throw new Error(
            "Unsupported image format returned by server."
        );
    }

    /* ================= IMAGE UNDERSTANDING ================= */

    async function understandImage(image, question) {
        if (
            typeof image !== "string" ||
            !image.startsWith("data:image/")
        ) {
            throw new Error(
                "Please select a valid image."
            );
        }

        if (image.length > MAX_IMAGE_DATA_LENGTH) {
            throw new Error(
                "Image is too large to process."
            );
        }

        if (
            typeof question !== "string" ||
            !question.trim()
        ) {
            throw new Error(
                "Please enter a question about the image."
            );
        }

        if (question.length > MAX_PROMPT_LENGTH) {
            throw new Error(
                "Your image question is too long."
            );
        }

        const data = await request(
            UNDERSTAND_IMAGE_ENDPOINT,
            {
                image,
                question: question.trim()
            }
        );

        if (
            typeof data.reply !== "string" ||
            !data.reply.trim()
        ) {
            throw new Error(
                "The AI returned an invalid response."
            );
        }

        return data.reply.trim();
    }

    /* ================= PUBLIC API ================= */

    window.SentraAPI = Object.freeze({
        sendMessage,
        generateImage,
        understandImage
    });

    console.log(
        "SENTRA API V1.0 initialized."
    );

})();
