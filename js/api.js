
/* SENTRA AI V2 — secure API client
   Chat and image-generation requests.
   Secret API keys remain in Netlify environment variables.
*/

(function () {
  "use strict";

  async function sendMessage(messages) {
    const response = await fetch("/.netlify/functions/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages })
    });

    let data = {};
    try {
      data = await response.json();
    } catch (_) {}

    if (!response.ok) {
      throw new Error(
        data.error || `Request failed (${response.status})`
      );
    }

    if (!data.reply || typeof data.reply !== "string") {
      throw new Error("SENTRA AI returned an empty response.");
    }

    return data.reply;
  }

  async function generateImage(prompt) {
    const response = await fetch(
      "/.netlify/functions/generate-image",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ prompt })
      }
    );

    let data = {};
    try {
      data = await response.json();
    } catch (_) {}

    if (!response.ok) {
      throw new Error(
        data.error || `Image request failed (${response.status})`
      );
    }

    if (
      !data.success ||
      typeof data.image !== "string" ||
      !data.image.startsWith("data:image/")
    ) {
      throw new Error("SENTRA AI could not retrieve the generated image.");
    }

    return data.image;
  }

  window.SentraAPI = {
    sendMessage,
    generateImage
  };
})();
