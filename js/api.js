
/* SENTRA AI V1 — Secure API Client
   Developed by AEQIRO Technologies
   Product: SENTRA AI

   Features:
   - AI chat
   - AI image generation
   - AI image understanding

   Security:
   - API keys remain on the server.
   - All requests use secure Netlify Functions.
*/

(function () {
    "use strict";

    const CHAT_ENDPOINT = "/.netlify/functions/chat";
    const IMAGE_ENDPOINT = "/.netlify/functions/generate-image";
    const UNDERSTAND_IMAGE_ENDPOINT =
        "/.netlify/functions/understand-image";

    async function handleResponse(response) {
        let data;

        try {
            data = await response.json();
        } catch {
            throw new Error("Invalid response from SENTRA server.");
        }

        if (!response.ok) {
            throw new Error(
                data.error || "Something went wrong. Please try again."
            );
        }

        return data;
    }

    async function sendMessage(messages) {
        if (!Array.isArray(messages) || messages.length === 0) {
            throw new Error("Please enter a message.");
        }

        const response = await fetch(CHAT_ENDPOINT, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ messages })
        });

        const data = await handleResponse(response);

        if (typeof data.reply !== "string") {
            throw new Error("The AI returned an invalid response.");
        }

        return data.reply;
    }

    async function generateImage(prompt, options = {}) {
        if (typeof prompt !== "string" || !prompt.trim()) {
            throw new Error("Please enter an image description.");
        }

        const response = await fetch(IMAGE_ENDPOINT, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                prompt: prompt.trim(),
                width: options.width || 1024,
                height: options.height || 1024
            })
        });

        const data = await handleResponse(response);

        if (typeof data.image !== "string" || !data.image.trim()) {
            throw new Error("The server returned an invalid image.");
        }

        // Accept either a complete data URL or raw base64.
        if (data.image.startsWith("data:image/")) {
            return data.image;
        }

        if (data.format === "base64") {
            return "data:image/png;base64," + data.image;
        }

        throw new Error("Unsupported image format returned by server.");
    }

    async function understandImage(image, question) {
        if (
            typeof image !== "string" ||
            !image.startsWith("data:image/")
        ) {
            throw new Error("Please select a valid image.");
        }

        if (typeof question !== "string" || !question.trim()) {
            throw new Error("Please enter a question about the image.");
        }

        const response = await fetch(UNDERSTAND_IMAGE_ENDPOINT, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                image,
                question: question.trim()
            })
        });

        const data = await handleResponse(response);

        if (typeof data.reply !== "string") {
            throw new Error("The AI returned an invalid response.");
        }

        return data.reply;
    }

    window.SentraAPI = {
        sendMessage,
        generateImage,
        understandImage
    };

})();
