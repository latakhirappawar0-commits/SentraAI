
/* SENTRA AI V2 — secure API client
   The secret API key stays in Netlify environment variables. */
(function () {
  "use strict";

  async function sendMessage(messages) {
    const response = await fetch("/.netlify/functions/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages })
    });

    let data = {};
    try { data = await response.json(); } catch (_) {}

    if (!response.ok) {
      throw new Error(data.error || `Request failed (${response.status})`);
    }
    if (!data.reply || typeof data.reply !== "string") {
      throw new Error("SENTRA AI returned an empty response.");
    }
    return data.reply;
  }

  window.SentraAPI = { sendMessage };
})();
