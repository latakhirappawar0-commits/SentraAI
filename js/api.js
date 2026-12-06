
/* SENTRA AI V2 — Secure API Client
   Developed by SENTRA Technologies
   Owner & Founder: Aarush Khandare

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

    // Shared response handler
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

    // Normal AI chat
    async function sendMessage(messages) {
        if (!Array.isArray(messages) || messages.length === 0) {
            throw new Error("Please enter a message.");
        }

        const response = await fetch(CHAT_ENDPOINT, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                messages: messages
            })
        });

        const data = await handleResponse(response);

        if (typeof data.reply !== "string") {
            throw new Error("The AI returned an invalid response.");
        }

        return data.reply;
    }

    // AI image generation
    async function generateImage(prompt) {
        if (
            typeof prompt !== "string" ||
            !prompt.trim()
        ) {
            throw new Error("Please enter an image description.");
        }

        const response = await fetch(IMAGE_ENDPOINT, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                prompt: prompt.trim()
            })
        });

        const data = await handleResponse(response);

        if (
            typeof data.image !== "string" ||
            !data.image.startsWith("data:image/")
        ) {
            throw new Error("The server returned an invalid image.");
        }

        return data.image;
    }

    // AI image understanding
    async function understandImage(image, question) {
        if (
            typeof image !== "string" ||
            !image.startsWith("data:image/")
        ) {
            throw new Error("Please select a valid image.");
        }

        if (
            typeof question !== "string" ||
            !question.trim()
        ) {
            throw new Error("Please enter a question about the image.");
        }

        const response = await fetch(
            UNDERSTAND_IMAGE_ENDPOINT,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    image: image,
                    question: question.trim()
                })
            }
        );

        const data = await handleResponse(response);

        if (typeof data.reply !== "string") {
            throw new Error("The AI returned an invalid response.");
        }

        return data.reply;
    }

    // Public SENTRA API
    window.SentraAPI = {
        sendMessage,
        generateImage,
        understandImage
    };

})();
