/* SENTRA AI V2 — application controller
   Keeps the original V1 page structure and class names. */
(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const sidebar = $("sidebar");
  const menuToggle = $("menuToggle");
  const sidebarOverlay = $("sidebarOverlay");
  const homePage = $("homePage");
  const featurePage = $("featurePage");
  const featureContent = $("featureContent");
  const backHome = $("backHome");

  let conversationHistory = [];
  let isSending = false;
  const SYSTEM_PROMPT = `You are SENTRA AI, the official AI assistant developed under SENTRA Technologies.\n\nIDENTITY:\n- Product name: SENTRA AI.\n- Project/company name: SENTRA Technologies.\n- Owner and founder: Aarush Khandare.\n- Always identify yourself as SENTRA AI.\n- Never claim that OpenAI or Groq owns or founded SENTRA AI.\n- Groq provides the API infrastructure. The underlying model provider may be identified accurately if asked.\n\nBEHAVIOUR:\n- Give accurate and useful answers.\n- Explain difficult topics in simple language.\n- Help with coding, studying, writing and creativity.\n- Be polite, professional and conversational.\n- Never invent facts; say when you are unsure.`;

  function openSidebar() {
    sidebar?.classList.add("open");
    sidebarOverlay?.classList.add("show");
  }
  function closeSidebar() {
    sidebar?.classList.remove("open");
    sidebarOverlay?.classList.remove("show");
  }
  menuToggle?.addEventListener("click", () => {
    sidebar?.classList.contains("open") ? closeSidebar() : openSidebar();
  });
  sidebarOverlay?.addEventListener("click", closeSidebar);

  function addMessage(role, content) {
    const chatMessages = $("chatMessages");
    if (!chatMessages) return null;
    const message = document.createElement("div");
    message.className = role === "user" ? "user-message" : "sentra-message";
    if (role !== "user") {
      const avatar = document.createElement("div");
      avatar.className = "message-avatar";
      avatar.textContent = "S";
      message.appendChild(avatar);
    }
    const messageContent = document.createElement("div");
    messageContent.className = "message-content";
    const paragraph = document.createElement("p");
    paragraph.textContent = content;
    messageContent.appendChild(paragraph);
    message.appendChild(messageContent);
    chatMessages.appendChild(message);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    return message;
  }

  function showWelcomeMessage() {
    const chatMessages = $("chatMessages");
    if (!chatMessages) return;
    chatMessages.innerHTML = `<div class="sentra-message"><div class="message-avatar">S</div><div class="message-content"><p>Hello! I'm SENTRA AI. How can I help you today?</p></div></div>`;
  }

  function getIdentityAnswer(message) {
    const text = message.toLowerCase().replace(/[?!.,]/g, " ").replace(/\s+/g, " ").trim();
    if ((text.includes("model") || text.includes("llm")) && /(created|made|developed|provider)/.test(text)) {
      return "The AI model and its provider are configured by SENTRA AI's backend. I can identify them accurately when that information is configured.";
    }
    if (text.includes("groq") && /(api|provider|host)/.test(text)) {
      return "Groq provides the API infrastructure used by this SENTRA AI application.";
    }
    const asksOwnership = /\b(owner|owns|ownership|founder|founded|creator|created|developer|developed)\b/.test(text);
    const asksIdentity = /\b(you|your|sentra|company|project|ai)\b/.test(text);
    if (asksOwnership && (asksIdentity || text.includes("who"))) {
      return "My owner and founder is Aarush Khandare. I am SENTRA AI, developed under SENTRA Technologies.";
    }
    if (/\b(who are you|what are you|your name|name of this ai|which ai are you)\b/.test(text)) {
      return "I am SENTRA AI, your intelligent AI assistant, developed under SENTRA Technologies.";
    }
    if ((text.includes("which company") || text.includes("what company") || text.includes("company name")) && (text.includes("you") || text.includes("sentra"))) {
      return "I am developed under SENTRA Technologies. My owner and founder is Aarush Khandare.";
    }
    return null;
  }

  function renderChat() {
    featureContent.innerHTML = `
      <div class="chat-workspace">
        <div class="chat-header"><div><h1>SENTRA AI</h1><p>Your intelligent workspace</p></div><button id="newChatButton">+ New Chat</button></div>
        <div class="chat-messages" id="chatMessages"><div class="sentra-message"><div class="message-avatar">S</div><div class="message-content"><p>Hello! I'm SENTRA AI. How can I help you today?</p></div></div></div>
        <div class="chat-input-area"><textarea id="chatInput" placeholder="Message SENTRA AI..." rows="1"></textarea><button id="sendButton">Send</button></div>
        <p class="chat-disclaimer">SENTRA AI can make mistakes. Verify important information.</p>
      </div>`;
    conversationHistory = [];
    const chatInput = $("chatInput");
    const sendButton = $("sendButton");
    $("newChatButton")?.addEventListener("click", () => {
      if (isSending) return;
      conversationHistory = [];
      showWelcomeMessage();
      chatInput.value = "";
      chatInput.focus();
    });
    sendButton?.addEventListener("click", sendMessage);
    chatInput?.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        sendMessage();
      }
    });
  }

  async function sendMessage() {
    if (isSending) return;
    const chatInput = $("chatInput");
    const sendButton = $("sendButton");
    if (!chatInput || !sendButton) return;
    const userMessage = chatInput.value.trim();
    if (!userMessage) return;
    isSending = true;
    sendButton.disabled = true;
    chatInput.disabled = true;
    addMessage("user", userMessage);
    chatInput.value = "";

    const identityAnswer = getIdentityAnswer(userMessage);
    if (identityAnswer) {
      conversationHistory.push({ role: "user", content: userMessage }, { role: "assistant", content: identityAnswer });
      addMessage("assistant", identityAnswer);
      isSending = false;
      sendButton.disabled = false;
      chatInput.disabled = false;
      chatInput.focus();
      return;
    }

    conversationHistory.push({ role: "user", content: userMessage });
    const loadingMessage = addMessage("assistant", "SENTRA AI is thinking...");
    const replyElement = loadingMessage?.querySelector("p");
    try {
      const reply = await window.SentraAPI.sendMessage([
        { role: "system", content: SYSTEM_PROMPT },
        ...conversationHistory.slice(-20)
      ]);
      if (replyElement) replyElement.textContent = reply;
      conversationHistory.push({ role: "assistant", content: reply });
    } catch (error) {
      console.error("SENTRA AI error:", error);
      if (replyElement) replyElement.textContent = "Sorry, something went wrong: " + error.message;
      conversationHistory.pop();
    } finally {
      isSending = false;
      sendButton.disabled = false;
      chatInput.disabled = false;
      chatInput.focus();
    }
  }

  function openPage(feature) {
    if (!window.SentraFeatures.featureDetails[feature]) return;
    if (homePage) homePage.style.display = "none";
    if (featurePage) { featurePage.hidden = false; featurePage.style.display = "block"; }
    if (feature === "chat") renderChat();
    else window.SentraFeatures.renderPlaceholder(feature, featureContent);
    closeSidebar();
    window.scrollTo(0, 0);
  }

  function showHome() {
    if (featurePage) { featurePage.hidden = true; featurePage.style.display = "none"; }
    if (homePage) homePage.style.display = "";
    if (featureContent) featureContent.innerHTML = "";
    closeSidebar();
    window.scrollTo(0, 0);
  }
  backHome?.addEventListener("click", showHome);

  document.addEventListener("click", (event) => {
    const action = event.target.closest(".action-card[data-page], .nav-item[data-page]");
    if (!action) return;
    event.preventDefault();
    const feature = action.dataset.page;
    if (feature === "home") showHome();
    else if (feature) openPage(feature);
  });

  function initializeSentraAI() {
    closeSidebar();
    if (featurePage) { featurePage.hidden = true; featurePage.style.display = "none"; }
    if (homePage) homePage.style.display = "";
    console.log("SENTRA AI V2 initialized.");
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initializeSentraAI);
  else initializeSentraAI();
})();
