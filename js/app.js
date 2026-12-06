
/* SENTRA AI V2 — Application Controller
   Developed by SENTRA Technologies
   Owner & Founder: Aarush Khandare

   Features:
   - Local chat history
   - Conversation management
   - Voice input
   - AI voice responses
   - AI image generation workspace (preview mode)
   - Existing V1 page structure preserved
*/

(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const STORAGE_KEY = "sentra_ai_v2_conversations";

  // Image generation remains disabled until
  // a parent/guardian has reviewed possible usage charges.
  const IMAGE_GENERATION_ENABLED = false;

  const sidebar = $("sidebar");
  const menuToggle = $("menuToggle");
  const sidebarOverlay = $("sidebarOverlay");
  const homePage = $("homePage");
  const featurePage = $("featurePage");
  const featureContent = $("featureContent");
  const backHome = $("backHome");

  let conversations = [];
  let activeConversationId = null;
  let conversationHistory = [];
  let isSending = false;

  // Voice controls
  let recognition = null;
  let isListening = false;
  let speechBaseText = "";
  let speechFinalText = "";

  const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  const SYSTEM_PROMPT = `You are SENTRA AI, the official AI assistant developed under SENTRA Technologies.

IDENTITY:
- Product name: SENTRA AI.
- Project/company name: SENTRA Technologies.
- Owner and founder: Aarush Khandare.
- Always identify yourself as SENTRA AI.
- Never claim that OpenAI or Groq owns or founded SENTRA AI.
- Groq provides the API infrastructure. The underlying model provider may be identified accurately if asked.

BEHAVIOUR:
- Give accurate and useful answers.
- Explain difficult topics in simple language.
- Help with coding, studying, writing and creativity.
- Be polite, professional and conversational.
- Never invent facts; say when you are unsure.`;

  /* ------------------------------
     STORAGE
  ------------------------------ */

  function loadConversations() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);

      if (!saved) return;

      const data = JSON.parse(saved);

      if (!data || !Array.isArray(data.conversations)) return;

      conversations = data.conversations
        .filter((conversation) =>
          conversation &&
          typeof conversation.id === "string" &&
          Array.isArray(conversation.messages)
        )
        .map((conversation) => ({
          id: conversation.id,
          title: typeof conversation.title === "string"
            ? conversation.title
            : "New Chat",
          updatedAt: Number(conversation.updatedAt) || Date.now(),
          messages: conversation.messages
            .filter((message) =>
              message &&
              ["user", "assistant"].includes(message.role) &&
              typeof message.content === "string"
            )
            .map((message) => ({
              role: message.role,
              content: message.content
            }))
        }));

      activeConversationId = data.activeConversationId || null;

      if (
        activeConversationId &&
        !conversations.some((item) => item.id === activeConversationId)
      ) {
        activeConversationId = null;
      }

    } catch (error) {
      console.error("SENTRA AI: Could not load chat history.", error);
      conversations = [];
      activeConversationId = null;
    }
  }

  function saveConversations() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          activeConversationId,
          conversations
        })
      );

      return true;

    } catch (error) {
      console.error("SENTRA AI: Could not save chat history.", error);
      return false;
    }
  }

  function createId() {
    if (
      window.crypto &&
      typeof window.crypto.randomUUID === "function"
    ) {
      return window.crypto.randomUUID();
    }

    return "sentra-" + Date.now() + "-" +
      Math.random().toString(36).slice(2, 10);
  }

  function getActiveConversation() {
    return conversations.find(
      (item) => item.id === activeConversationId
    ) || null;
  }

  function createConversation() {
    const conversation = {
      id: createId(),
      title: "New Chat",
      updatedAt: Date.now(),
      messages: []
    };

    conversations.unshift(conversation);
    activeConversationId = conversation.id;
    conversationHistory = conversation.messages;

    saveConversations();
    renderHistoryList();

    return conversation;
  }

  function saveCurrentConversation() {
    const conversation = getActiveConversation();

    if (!conversation) return;

    conversation.messages = conversationHistory;
    conversation.updatedAt = Date.now();

    saveConversations();
    renderHistoryList();
  }

  function updateConversationTitle(userMessage) {
    const conversation = getActiveConversation();

    if (!conversation) return;

    if (conversation.title === "New Chat") {
      const cleanTitle = userMessage
        .replace(/\s+/g, " ")
        .trim();

      if (cleanTitle) {
        conversation.title = cleanTitle.length > 36
          ? cleanTitle.slice(0, 36).trim() + "..."
          : cleanTitle;
      }
    }

    conversation.updatedAt = Date.now();
  }

  /* ------------------------------
     SIDEBAR
  ------------------------------ */

  function openSidebar() {
    sidebar?.classList.add("open");
    sidebarOverlay?.classList.add("show");
  }

  function closeSidebar() {
    sidebar?.classList.remove("open");
    sidebarOverlay?.classList.remove("show");
  }

  menuToggle?.addEventListener("click", () => {
    sidebar?.classList.contains("open")
      ? closeSidebar()
      : openSidebar();
  });

  sidebarOverlay?.addEventListener("click", closeSidebar);

  /* ------------------------------
     CHAT HISTORY UI
  ------------------------------ */

  function addHistoryStyles() {
    if ($("sentraHistoryStyles")) return;

    const style = document.createElement("style");
    style.id = "sentraHistoryStyles";

    style.textContent = `
      .sentra-history-panel {
        flex: 0 1 190px;
        min-height: 105px;
        display: flex;
        flex-direction: column;
        overflow: hidden;
        padding: 12px 0;
        border-top: 1px solid rgba(255,255,255,.12);
      }

      .sentra-history-heading {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        margin-bottom: 9px;
        color: #d9dbe4;
        font-size: 13px;
        font-weight: bold;
      }

      .sentra-history-new {
        border: 1px solid rgba(0,229,255,.35);
        background: rgba(0,229,255,.08);
        color: #00e5ff;
        border-radius: 7px;
        padding: 5px 8px;
        font-size: 11px;
        cursor: pointer;
      }

      .sentra-history-list {
        min-height: 0;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 5px;
        scrollbar-width: thin;
        scrollbar-color: #31516c transparent;
      }

      .sentra-history-item {
        display: flex;
        align-items: center;
        gap: 3px;
        min-width: 0;
        border-radius: 7px;
        background: rgba(255,255,255,.035);
      }

      .sentra-history-item.active {
        background: rgba(0,229,255,.12);
        outline: 1px solid rgba(0,229,255,.18);
      }

      .sentra-history-open {
        flex: 1;
        min-width: 0;
        padding: 8px 7px;
        overflow: hidden;
        border: none;
        background: transparent;
        color: #cbd7e9;
        text-align: left;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-size: 11px;
        cursor: pointer;
      }

      .sentra-history-item.active .sentra-history-open {
        color: #00e5ff;
      }

      .sentra-history-action {
        flex-shrink: 0;
        width: 25px;
        height: 29px;
        border: none;
        background: transparent;
        color: #91a4bd;
        font-size: 13px;
        cursor: pointer;
        border-radius: 5px;
      }

      .sentra-history-action:hover {
        color: #00e5ff;
        background: rgba(0,229,255,.1);
      }

      .sentra-history-empty {
        padding: 7px 3px;
        color: #8294ad;
        font-size: 11px;
        line-height: 1.5;
      }

      @media (max-width: 700px) {
        .sentra-history-panel {
          flex-basis: 185px;
        }
      }
    `;

    document.head.appendChild(style);
  }

  function ensureHistoryPanel() {
    if (!sidebar) return null;

    let panel = $("sentraHistoryPanel");

    if (panel) return panel;

    addHistoryStyles();

    panel = document.createElement("section");
    panel.id = "sentraHistoryPanel";
    panel.className = "sentra-history-panel";

    panel.innerHTML = `
      <div class="sentra-history-heading">
        <span>Chat History</span>
        <button type="button" class="sentra-history-new"
          data-history-action="new">+ New</button>
      </div>
      <div class="sentra-history-list" id="sentraHistoryList"></div>
    `;

    const accountSection = sidebar.querySelector(".account-section");

    if (accountSection) {
      sidebar.insertBefore(panel, accountSection);
    } else {
      sidebar.appendChild(panel);
    }

    panel.addEventListener("click", (event) => {
      const button = event.target.closest(
        "button[data-history-action]"
      );

      if (!button) return;

      const action = button.dataset.historyAction;
      const id = button.dataset.id;

      if (action === "new") {
        startNewChat();
      } else if (action === "open" && id) {
        openConversation(id);
      } else if (action === "rename" && id) {
        renameConversation(id);
      } else if (action === "delete" && id) {
        deleteConversation(id);
      }
    });

    renderHistoryList();

    return panel;
  }

  function renderHistoryList() {
    const list = $("sentraHistoryList");

    if (!list) return;

    list.replaceChildren();

    if (conversations.length === 0) {
      const empty = document.createElement("div");
      empty.className = "sentra-history-empty";
      empty.textContent = "Your conversations will appear here.";
      list.appendChild(empty);
      return;
    }

    const sorted = [...conversations].sort(
      (a, b) => b.updatedAt - a.updatedAt
    );

    sorted.forEach((conversation) => {
      const item = document.createElement("div");
      item.className = "sentra-history-item";

      if (conversation.id === activeConversationId) {
        item.classList.add("active");
      }

      const openButton = document.createElement("button");
      openButton.type = "button";
      openButton.className = "sentra-history-open";
      openButton.dataset.historyAction = "open";
      openButton.dataset.id = conversation.id;
      openButton.textContent = conversation.title || "New Chat";
      openButton.title = conversation.title || "New Chat";

      const renameButton = document.createElement("button");
      renameButton.type = "button";
      renameButton.className = "sentra-history-action";
      renameButton.dataset.historyAction = "rename";
      renameButton.dataset.id = conversation.id;
      renameButton.textContent = "✎";
      renameButton.title = "Rename conversation";
      renameButton.setAttribute("aria-label", "Rename conversation");

      const deleteButton = document.createElement("button");
      deleteButton.type = "button";
      deleteButton.className = "sentra-history-action";
      deleteButton.dataset.historyAction = "delete";
      deleteButton.dataset.id = conversation.id;
      deleteButton.textContent = "×";
      deleteButton.title = "Delete conversation";
      deleteButton.setAttribute("aria-label", "Delete conversation");

      item.append(openButton, renameButton, deleteButton);
      list.appendChild(item);
    });
  }

  function openConversation(id) {
    const conversation = conversations.find(
      (item) => item.id === id
    );

    if (!conversation || isSending) return;

    stopListening();
    stopSpeaking();

    activeConversationId = id;
    conversationHistory = conversation.messages;

    saveConversations();
    renderChat();
    closeSidebar();
  }

  function renameConversation(id) {
    const conversation = conversations.find(
      (item) => item.id === id
    );

    if (!conversation) return;

    const newTitle = window.prompt(
      "Enter a new conversation name:",
      conversation.title
    );

    if (newTitle === null) return;

    const cleanTitle = newTitle.trim();

    if (!cleanTitle) {
      window.alert("Conversation name cannot be empty.");
      return;
    }

    conversation.title = cleanTitle.slice(0, 60);
    conversation.updatedAt = Date.now();

    saveConversations();
    renderHistoryList();
  }

  function deleteConversation(id) {
    const conversation = conversations.find(
      (item) => item.id === id
    );

    if (!conversation) return;

    const confirmed = window.confirm(
      'Delete "' + conversation.title + '"? This cannot be undone.'
    );

    if (!confirmed) return;

    conversations = conversations.filter(
      (item) => item.id !== id
    );

    if (activeConversationId === id) {
      activeConversationId = null;
      conversationHistory = [];

      if (conversations.length > 0) {
        conversations.sort(
          (a, b) => b.updatedAt - a.updatedAt
        );

        activeConversationId = conversations[0].id;
        conversationHistory = conversations[0].messages;
      } else {
        createConversation();
      }

      renderChat();
    }

    saveConversations();
    renderHistoryList();
  }

  function startNewChat() {
    if (isSending) return;

    stopListening();
    stopSpeaking();

    createConversation();
    renderChat();
    closeSidebar();
  }

  /* ------------------------------
     VOICE INPUT
  ------------------------------ */

  function setVoiceStatus(message) {
    const status = $("voiceStatus");

    if (status) {
      status.textContent = message || "";
    }
  }

  function updateMicButton() {
    const button = $("micButton");

    if (!button) return;

    button.textContent = isListening ? "Stop Mic" : "Mic";
    button.classList.toggle("listening", isListening);
    button.setAttribute(
      "aria-label",
      isListening ? "Stop voice input" : "Start voice input"
    );

    button.title = isListening
      ? "Stop voice input"
      : "Start voice input";
  }

  function startListening() {
    if (!SpeechRecognition) {
      setVoiceStatus(
        "Voice input is not supported by this browser."
      );
      return;
    }

    if (isSending) {
      setVoiceStatus("Wait until SENTRA AI finishes responding.");
      return;
    }

    if (isListening && recognition) {
      stopListening();
      return;
    }

    const chatInput = $("chatInput");

    if (!chatInput) return;

    try {
      recognition = new SpeechRecognition();

      recognition.lang = "en-IN";
      recognition.continuous = true;
      recognition.interimResults = true;

      speechBaseText = chatInput.value.trim();
      speechFinalText = "";

      recognition.onstart = () => {
        isListening = true;
        updateMicButton();
        setVoiceStatus("Listening... Speak now.");
      };

      recognition.onresult = (event) => {
        let interimTranscript = "";

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const transcript = event.results[i][0].transcript;

          if (event.results[i].isFinal) {
            speechFinalText += transcript + " ";
          } else {
            interimTranscript += transcript;
          }
        }

        const spokenText = [
          speechBaseText,
          speechFinalText.trim(),
          interimTranscript.trim()
        ].filter(Boolean).join(" ");

        chatInput.value = spokenText;
      };

      recognition.onerror = (event) => {
        let message = "Voice input could not start.";

        if (
          event.error === "not-allowed" ||
          event.error === "service-not-allowed"
        ) {
          message = "Microphone permission was denied. Check browser permissions.";
        } else if (event.error === "no-speech") {
          message = "No speech detected. Try speaking again.";
        } else if (event.error === "network") {
          message = "Speech recognition needs a working internet connection.";
        }

        setVoiceStatus(message);
      };

      recognition.onend = () => {
        isListening = false;
        updateMicButton();

        if (
          $("voiceStatus")?.textContent === "Listening... Speak now."
        ) {
          setVoiceStatus("Voice input stopped.");
        }

        recognition = null;
      };

      recognition.start();

    } catch (error) {
      isListening = false;
      updateMicButton();

      setVoiceStatus(
        "Could not start the microphone. Please try again."
      );

      console.error("SENTRA AI voice input error:", error);
    }
  }

  function stopListening() {
    if (recognition) {
      try {
        recognition.stop();
      } catch (error) {
        console.warn("SENTRA AI: Could not stop recognition.", error);
      }
    }

    isListening = false;
    updateMicButton();
  }

  /* ------------------------------
     AI VOICE RESPONSE
  ------------------------------ */

  function speakLatestReply() {
    if (!("speechSynthesis" in window)) {
      setVoiceStatus(
        "Voice responses are not supported by this browser."
      );
      return;
    }

    const latestReply = [...conversationHistory]
      .reverse()
      .find((message) =>
        message.role === "assistant" &&
        typeof message.content === "string" &&
        message.content.trim() &&
        message.content !== "SENTRA AI is thinking..."
      );

    if (!latestReply) {
      setVoiceStatus("There is no AI response to read yet.");
      return;
    }

    stopSpeaking();

    const utterance = new SpeechSynthesisUtterance(
      latestReply.content
    );

    utterance.lang = "en-IN";
    utterance.rate = 1;
    utterance.pitch = 1;

    utterance.onstart = () => {
      setVoiceStatus("SENTRA AI is speaking...");
    };

    utterance.onend = () => {
      setVoiceStatus("Finished speaking.");
    };

    utterance.onerror = () => {
      setVoiceStatus("Could not play the voice response.");
    };

    window.speechSynthesis.speak(utterance);
  }

  function stopSpeaking() {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }

  /* ------------------------------
     CHAT MESSAGES
  ------------------------------ */

  function addMessage(role, content) {
    const chatMessages = $("chatMessages");

    if (!chatMessages) return null;

    const message = document.createElement("div");

    message.className =
      role === "user" ? "user-message" : "sentra-message";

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

    chatMessages.innerHTML = `
      <div class="sentra-message">
        <div class="message-avatar">S</div>
        <div class="message-content">
          <p>Hello! I'm SENTRA AI. How can I help you today?</p>
        </div>
      </div>
    `;
  }

  function restoreMessages() {
    const chatMessages = $("chatMessages");

    if (!chatMessages) return;

    chatMessages.replaceChildren();

    if (conversationHistory.length === 0) {
      showWelcomeMessage();
      return;
    }

    conversationHistory.forEach((message) => {
      addMessage(message.role, message.content);
    });
  }

  /* ------------------------------
     IDENTITY ANSWERS
  ------------------------------ */

  function getIdentityAnswer(message) {
    const text = message.toLowerCase()
      .replace(/[?!.,]/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    if (
      (text.includes("model") || text.includes("llm")) &&
      /(created|made|developed|provider)/.test(text)
    ) {
      return "The AI model and its provider are configured by SENTRA AI's backend. I can identify them accurately when that information is configured.";
    }

    if (
      text.includes("groq") &&
      /(api|provider|host)/.test(text)
    ) {
      return "Groq provides the API infrastructure used by this SENTRA AI application.";
    }

    const asksOwnership =
      /\b(owner|owns|ownership|founder|founded|creator|created|developer|developed)\b/
        .test(text);

    const asksIdentity =
      /\b(you|your|sentra|company|project|ai)\b/.test(text);

    if (asksOwnership && (asksIdentity || text.includes("who"))) {
      return "My owner and founder is Aarush Khandare. I am SENTRA AI, developed under SENTRA Technologies.";
    }

    if (
      /\b(who are you|what are you|your name|name of this ai|which ai are you)\b/
        .test(text)
    ) {
      return "I am SENTRA AI, your intelligent AI assistant, developed under SENTRA Technologies.";
    }

    if (
      (
        text.includes("which company") ||
        text.includes("what company") ||
        text.includes("company name")
      ) &&
      (text.includes("you") || text.includes("sentra"))
    ) {
      return "I am developed under SENTRA Technologies. My owner and founder is Aarush Khandare.";
    }

    return null;
  }

  /* ------------------------------
     CHAT WORKSPACE
  ------------------------------ */

  function renderChat() {
    stopListening();
    stopSpeaking();

    ensureHistoryPanel();

    let conversation = getActiveConversation();

    if (!conversation) {
      if (conversations.length > 0) {
        conversations.sort(
          (a, b) => b.updatedAt - a.updatedAt
        );

        conversation = conversations[0];
        activeConversationId = conversation.id;
      } else {
        conversation = createConversation();
      }
    }

    conversationHistory = conversation.messages;

    featureContent.innerHTML = `
      <div class="chat-workspace">
        <div class="chat-header">
          <div>
            <h1>SENTRA AI</h1>
            <p>Your intelligent workspace</p>
          </div>
          <button id="newChatButton" type="button">+ New Chat</button>
        </div>

        <div class="chat-messages" id="chatMessages"></div>

        <div class="chat-input-area">
          <textarea id="chatInput"
            placeholder="Message SENTRA AI..."
            rows="1"></textarea>

          <button id="micButton"
            type="button"
            aria-label="Start voice input"
            title="Start voice input">Mic</button>

          <button id="sendButton" type="button">Send</button>

          <button id="speakButton"
            type="button"
            aria-label="Read latest AI response"
            title="Read latest AI response">Speak</button>

          <button id="stopSpeakingButton"
            type="button"
            aria-label="Stop voice response"
            title="Stop voice response">Stop</button>
        </div>

        <p id="voiceStatus" class="voice-status"
          role="status" aria-live="polite"></p>

        <p class="chat-disclaimer">
          SENTRA AI can make mistakes. Verify important information.
        </p>
      </div>
    `;

    restoreMessages();
    renderHistoryList();

    const chatInput = $("chatInput");
    const sendButton = $("sendButton");

    $("newChatButton")?.addEventListener("click", startNewChat);
    sendButton?.addEventListener("click", sendMessage);
    $("micButton")?.addEventListener("click", startListening);

    $("speakButton")?.addEventListener(
      "click",
      speakLatestReply
    );

    $("stopSpeakingButton")?.addEventListener(
      "click",
      () => {
        stopSpeaking();
        setVoiceStatus("Voice playback stopped.");
      }
    );

    chatInput?.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        sendMessage();
      }
    });
  }

  /* ------------------------------
     IMAGE WORKSPACE STYLES
  ------------------------------ */

  function addImageWorkspaceStyles() {
    if ($("sentraImageStyles")) return;

    const style = document.createElement("style");
    style.id = "sentraImageStyles";

    style.textContent = `
      .sentra-image-workspace {
        width: 100%;
        max-width: 900px;
        margin: 0 auto;
        padding: 20px;
        color: var(--white);
      }

      .sentra-image-header {
        margin-bottom: 24px;
      }

      .sentra-image-header h1 {
        font-size: 26px;
        margin-bottom: 8px;
      }

      .sentra-image-header p,
      .sentra-image-edit-panel p {
        color: var(--muted);
        line-height: 1.6;
      }

      .sentra-image-panel,
      .sentra-image-edit-panel {
        background: var(--panel);
        border: 1px solid rgba(0, 229, 255, .18);
        border-radius: 14px;
        padding: 20px;
        margin-bottom: 20px;
      }

      .sentra-image-panel label {
        display: block;
        margin-bottom: 12px;
        font-weight: 600;
      }

      #sentraImagePrompt {
        width: 100%;
        min-height: 110px;
        resize: vertical;
        padding: 14px;
        border-radius: 10px;
        border: 1px solid rgba(0, 229, 255, .25);
        background: #080f25;
        color: var(--white);
        font: inherit;
        outline: none;
      }

      #sentraImagePrompt:focus {
        border-color: var(--cyan);
      }

      .sentra-image-actions {
        display: flex;
        justify-content: flex-end;
        margin-top: 14px;
      }

      #sentraGenerateButton {
        padding: 12px 20px;
        border: 1px solid var(--cyan);
        border-radius: 9px;
        background: rgba(0, 229, 255, .1);
        color: var(--cyan);
        font-weight: bold;
        cursor: pointer;
      }

      #sentraGenerateButton:disabled {
        opacity: .5;
        cursor: not-allowed;
      }

      #sentraImageStatus {
        margin-top: 14px;
        color: var(--muted);
        font-size: 13px;
        line-height: 1.5;
      }

      .sentra-image-result {
        margin-top: 18px;
      }

      .sentra-image-result img {
        display: block;
        width: 100%;
        height: auto;
        max-height: 650px;
        object-fit: contain;
        border-radius: 12px;
      }

      .sentra-image-edit-panel h2 {
        margin-bottom: 10px;
        font-size: 19px;
      }

      .sentra-image-coming-soon {
        margin-top: 12px;
        color: var(--cyan) !important;
        font-size: 13px;
      }

      @media (max-width: 600px) {
        .sentra-image-workspace {
          padding: 12px;
        }

        .sentra-image-panel,
        .sentra-image-edit-panel {
          padding: 14px;
        }

        .sentra-image-header h1 {
          font-size: 22px;
        }

        #sentraGenerateButton {
          width: 100%;
        }
      }
    `;

    document.head.appendChild(style);
  }

  /* ------------------------------
     IMAGE WORKSPACE
  ------------------------------ */

  function renderImageWorkspace() {
    addImageWorkspaceStyles();

    featureContent.innerHTML = `
      <div class="sentra-image-workspace">

        <div class="sentra-image-header">
          <h1>AI Image Studio</h1>
          <p>Turn your imagination into visuals.</p>
        </div>

        <div class="sentra-image-panel">

          <label for="sentraImagePrompt">
            Describe the image you want to create
          </label>

          <textarea
            id="sentraImagePrompt"
            rows="4"
            maxlength="2000"
            placeholder="Example: A futuristic city at night, glowing blue lights, cinematic atmosphere..."
          ></textarea>

          <div class="sentra-image-actions">
            <button id="sentraGenerateButton" type="button">
              Generate Image
            </button>
          </div>

          <p id="sentraImageStatus" role="status" aria-live="polite">
            Image generation is currently in preview mode.
          </p>

          <div id="sentraImageResult"
               class="sentra-image-result"></div>

        </div>

        <div class="sentra-image-edit-panel">
          <h2>Image Editing</h2>
          <p>
            Upload an image and describe the changes you want.
          </p>
          <p class="sentra-image-coming-soon">
            Image editing integration is coming next.
          </p>
        </div>

      </div>
    `;

    const generateButton = $("sentraGenerateButton");
    const promptInput = $("sentraImagePrompt");
    const status = $("sentraImageStatus");

    generateButton?.addEventListener("click", async () => {
      const prompt = promptInput?.value.trim();

      if (!prompt) {
        status.textContent = "Please describe the image first.";
        return;
      }

      if (!IMAGE_GENERATION_ENABLED) {
        status.textContent =
          "Preview mode: image generation is not enabled yet. No request was sent.";
        return;
      }

      if (
        !window.SentraAPI ||
        typeof window.SentraAPI.generateImage !== "function"
      ) {
        status.textContent =
          "Image service is currently unavailable.";
        return;
      }

      generateButton.disabled = true;
      status.textContent = "Creating your image...";

      try {
        const imageData =
          await window.SentraAPI.generateImage(prompt);

        const result = $("sentraImageResult");

        if (!result) return;

        result.replaceChildren();

        const image = document.createElement("img");
        image.src = imageData;
        image.alt = "Image generated by SENTRA AI";

        result.appendChild(image);

        status.textContent = "Your image is ready.";

      } catch (error) {
        console.error("SENTRA image generation error:", error);

        status.textContent =
          error.message || "Image generation failed.";

      } finally {
        generateButton.disabled = false;
      }
    });
  }

  /* ------------------------------
     SEND MESSAGE
  ------------------------------ */

  async function sendMessage() {
    if (isSending) return;

    const chatInput = $("chatInput");
    const sendButton = $("sendButton");

    if (!chatInput || !sendButton) return;

    const userMessage = chatInput.value.trim();

    if (!userMessage) return;

    const conversation = getActiveConversation();

    if (!conversation) return;

    stopListening();
    stopSpeaking();

    isSending = true;
    sendButton.disabled = true;
    chatInput.disabled = true;

    addMessage("user", userMessage);
    chatInput.value = "";

    conversationHistory.push({
      role: "user",
      content: userMessage
    });

    updateConversationTitle(userMessage);
    saveCurrentConversation();

    const identityAnswer = getIdentityAnswer(userMessage);

    if (identityAnswer) {
      conversationHistory.push({
        role: "assistant",
        content: identityAnswer
      });

      addMessage("assistant", identityAnswer);
      saveCurrentConversation();

      isSending = false;
      sendButton.disabled = false;
      chatInput.disabled = false;
      chatInput.focus();

      return;
    }

    const loadingMessage = addMessage(
      "assistant",
      "SENTRA AI is thinking..."
    );

    const replyElement = loadingMessage?.querySelector("p");

    try {
      if (
        !window.SentraAPI ||
        typeof window.SentraAPI.sendMessage !== "function"
      ) {
        throw new Error("SENTRA AI API is not available.");
      }

      const reply = await window.SentraAPI.sendMessage([
        { role: "system", content: SYSTEM_PROMPT },
        ...conversationHistory.slice(-20)
      ]);

      if (typeof reply !== "string" || !reply.trim()) {
        throw new Error("The AI returned an empty response.");
      }

      if (replyElement) {
        replyElement.textContent = reply;
      }

      conversationHistory.push({
        role: "assistant",
        content: reply
      });

      saveCurrentConversation();

    } catch (error) {
      console.error("SENTRA AI error:", error);

      if (replyElement) {
        replyElement.textContent =
          "Sorry, something went wrong: " +
          (error.message || "Please try again.");
      }

      saveCurrentConversation();

    } finally {
      isSending = false;

      const currentSendButton = $("sendButton");
      const currentChatInput = $("chatInput");

      if (currentSendButton) {
        currentSendButton.disabled = false;
      }

      if (currentChatInput) {
        currentChatInput.disabled = false;
        currentChatInput.focus();
      }
    }
  }

  /* ------------------------------
     PAGE NAVIGATION
  ------------------------------ */

  function openPage(feature) {
    if (!window.SentraFeatures?.featureDetails?.[feature]) {
      return;
    }

    if (homePage) {
      homePage.style.display = "none";
    }

    if (featurePage) {
      featurePage.hidden = false;
      featurePage.style.display = "block";
    }

    if (feature === "chat") {
      renderChat();

    } else {
      stopListening();
      stopSpeaking();

      if (feature === "image") {
        renderImageWorkspace();
      } else {
        window.SentraFeatures.renderPlaceholder(
          feature,
          featureContent
        );
      }
    }

    closeSidebar();
    window.scrollTo(0, 0);
  }

  function showHome() {
    stopListening();
    stopSpeaking();

    if (featurePage) {
      featurePage.hidden = true;
      featurePage.style.display = "none";
    }

    if (homePage) {
      homePage.style.display = "";
    }

    if (featureContent) {
      featureContent.innerHTML = "";
    }

    closeSidebar();
    window.scrollTo(0, 0);
  }

  backHome?.addEventListener("click", showHome);

  document.addEventListener("click", (event) => {
    const action = event.target.closest(
      ".action-card[data-page], .nav-item[data-page]"
    );

    if (!action) return;

    event.preventDefault();

    const feature = action.dataset.page;

    if (feature === "home") {
      showHome();
    } else if (feature) {
      openPage(feature);
    }
  });

  /* ------------------------------
     INITIALIZATION
  ------------------------------ */

  function initializeSentraAI() {
    loadConversations();
    ensureHistoryPanel();
    renderHistoryList();

    closeSidebar();

    if (featurePage) {
      featurePage.hidden = true;
      featurePage.style.display = "none";
    }

    if (homePage) {
      homePage.style.display = "";
    }

    console.log("SENTRA AI V2 initialized.");
  }

  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",
      initializeSentraAI
    );
  } else {
    initializeSentraAI();
  }

})();
