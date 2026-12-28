
/* =====================================================
   SENTRA AI V2 — Application Controller
   Developed by AEQIRO Technologies
   Owner & Founder: Aarush Khandare
===================================================== */

(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);

  const STORAGE_KEY = "sentra_ai_v2_conversations";

  const IMAGE_GENERATION_ENABLED = true;
  const IMAGE_UNDERSTANDING_ENABLED = true;

  const MAX_IMAGE_SIZE = 4 * 1024 * 1024;

  const ALLOWED_IMAGE_TYPES = [
    "image/jpeg",
    "image/png",
    "image/webp"
  ];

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
  let selectedImage = null;

  let recognition = null;
  let isListening = false;
  let speechBaseText = "";
  let speechFinalText = "";

  const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  /* =========================================
     NAVIGATION STATE
  ========================================= */

  function updateActiveNavigation(page) {
    document
      .querySelectorAll(".nav-item[data-page], .mobile-nav-item[data-page]")
      .forEach((item) => {
        const active = item.dataset.page === page;

        item.classList.toggle("active", active);

        if (active) {
          item.setAttribute("aria-current", "page");
        } else {
          item.removeAttribute("aria-current");
        }
      });
  }

  /* =========================================
     STORAGE
  ========================================= */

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
        !conversations.some(
          (item) => item.id === activeConversationId
        )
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

  /* =========================================
     SIDEBAR
  ========================================= */

  function openSidebar() {
    sidebar?.classList.add("open");
    sidebarOverlay?.classList.add("show");

    menuToggle?.setAttribute("aria-expanded", "true");
    menuToggle?.setAttribute("aria-label", "Close navigation");
  }

  function closeSidebar() {
    sidebar?.classList.remove("open");
    sidebarOverlay?.classList.remove("show");

    menuToggle?.setAttribute("aria-expanded", "false");
    menuToggle?.setAttribute("aria-label", "Open navigation");
  }

  menuToggle?.addEventListener("click", () => {
    sidebar?.classList.contains("open")
      ? closeSidebar()
      : openSidebar();
  });

  sidebarOverlay?.addEventListener("click", closeSidebar);

  /* =========================================
     CHAT HISTORY STYLES
  ========================================= */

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

  /* =========================================
     CHAT HISTORY PANEL
  ========================================= */

  function ensureHistoryPanel() {
    if (!sidebar) return null;

    let panel = $("sentraHistoryPanel");

    if (panel) return panel;

    addHistoryStyles();

    panel = document.createElement("section");
    panel.id = "sentraHistoryPanel";
    panel.className = "sentra-history-panel";

    const heading = document.createElement("div");
    heading.className = "sentra-history-heading";

    const title = document.createElement("span");
    title.textContent = "Chat History";

    const newButton = document.createElement("button");
    newButton.type = "button";
    newButton.className = "sentra-history-new";
    newButton.dataset.historyAction = "new";
    newButton.textContent = "+ New";

    heading.append(title, newButton);

    const list = document.createElement("div");
    list.className = "sentra-history-list";
    list.id = "sentraHistoryList";

    panel.append(heading, list);

    const accountSection =
      sidebar.querySelector(".account-section");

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

      if (action === "new") startNewChat();
      else if (action === "open" && id) openConversation(id);
      else if (action === "rename" && id) renameConversation(id);
      else if (action === "delete" && id) deleteConversation(id);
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
      empty.textContent =
        "Your conversations will appear here.";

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
    clearSelectedImage();

    activeConversationId = id;
    conversationHistory = conversation.messages;

    saveConversations();

    openPage("chat");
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

      clearSelectedImage();

      if (conversations.length > 0) {
        conversations.sort(
          (a, b) => b.updatedAt - a.updatedAt
        );

        activeConversationId = conversations[0].id;
        conversationHistory = conversations[0].messages;

      } else {
        createConversation();
      }

      if (featurePage && !featurePage.hidden) {
        renderChat();
      }
    }

    saveConversations();
    renderHistoryList();
  }

  function startNewChat() {
    if (isSending) return;

    stopListening();
    stopSpeaking();
    clearSelectedImage();

    createConversation();
    openPage("chat");
    closeSidebar();
  }

  /* =========================================
     IMAGE ATTACHMENTS
  ========================================= */

  function addAttachmentStyles() {
    if ($("sentraAttachmentStyles")) return;

    const style = document.createElement("style");
    style.id = "sentraAttachmentStyles";

    style.textContent = `
      .sentra-attachment-button {
        flex-shrink: 0;
        cursor: pointer;
        background: rgba(0,229,255,.08);
        color: var(--cyan);
        border: 1px solid rgba(0,229,255,.4);
        border-radius: 10px;
        padding: 12px 13px;
        font-size: 17px;
      }

      .sentra-attachment-button:hover {
        background: rgba(0,229,255,.18);
      }

      .sentra-attachment-preview {
        display: none;
        align-items: center;
        gap: 12px;
        padding: 10px 14px;
        margin: 0 12px 8px;
        border: 1px solid rgba(0,229,255,.25);
        background: rgba(0,229,255,.06);
        border-radius: 10px;
      }

      .sentra-attachment-preview.visible {
        display: flex;
      }

      .sentra-attachment-thumbnail {
        width: 58px;
        height: 58px;
        flex-shrink: 0;
        object-fit: cover;
        border-radius: 7px;
      }

      .sentra-attachment-info {
        flex: 1;
        min-width: 0;
        color: var(--white);
        font-size: 12px;
        overflow-wrap: anywhere;
      }

      .sentra-attachment-remove {
        flex-shrink: 0;
        border: none;
        border-radius: 7px;
        padding: 8px 11px;
        background: rgba(255,70,90,.12);
        color: #ff8290;
        cursor: pointer;
      }

      .sentra-message-image {
        display: block;
        width: 100%;
        max-width: 260px;
        max-height: 260px;
        object-fit: contain;
        border-radius: 10px;
        margin-bottom: 9px;
      }

      @media (max-width: 600px) {
        .sentra-attachment-button {
          padding: 11px 12px;
        }

        .sentra-attachment-preview {
          margin-left: 8px;
          margin-right: 8px;
        }
      }
    `;

    document.head.appendChild(style);
  }

  function clearSelectedImage() {
    selectedImage = null;

    const preview = $("sentraAttachmentPreview");
    const fileInput = $("sentraImageInput");

    if (preview) {
      preview.classList.remove("visible");
      preview.replaceChildren();
    }

    if (fileInput) fileInput.value = "";
  }

  function selectImageFile(file) {
    if (!file) return;

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      window.alert("Please select a JPEG, PNG or WebP image.");
      return;
    }

    if (file.size > MAX_IMAGE_SIZE) {
      window.alert("Please select an image smaller than 4 MB.");
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      if (typeof reader.result !== "string") {
        window.alert("Could not read this image. Please try again.");
        return;
      }

      selectedImage = {
        data: reader.result,
        name: file.name,
        type: file.type
      };

      renderAttachmentPreview();
    };

    reader.onerror = () => {
      window.alert("Could not read this image. Please try again.");
    };

    reader.readAsDataURL(file);
  }

  function renderAttachmentPreview() {
    const preview = $("sentraAttachmentPreview");

    if (!preview || !selectedImage) return;

    preview.replaceChildren();

    const thumbnail = document.createElement("img");
    thumbnail.className = "sentra-attachment-thumbnail";
    thumbnail.src = selectedImage.data;
    thumbnail.alt = "Selected image preview";

    const info = document.createElement("div");
    info.className = "sentra-attachment-info";
    info.textContent = selectedImage.name;

    const removeButton = document.createElement("button");
    removeButton.type = "button";
    removeButton.className = "sentra-attachment-remove";
    removeButton.textContent = "Remove";
    removeButton.setAttribute("aria-label", "Remove attached image");

    removeButton.addEventListener("click", clearSelectedImage);

    preview.append(thumbnail, info, removeButton);
    preview.classList.add("visible");
  }

  /* =========================================
     VOICE INPUT
  ========================================= */

  function setVoiceStatus(message) {
    const status = $("voiceStatus");

    if (status) status.textContent = message || "";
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
      setVoiceStatus(
        "Wait until SENTRA AI finishes responding."
      );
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

        for (
          let i = event.resultIndex;
          i < event.results.length;
          i++
        ) {
          const transcript =
            event.results[i][0].transcript;

          if (event.results[i].isFinal) {
            speechFinalText += transcript + " ";
          } else {
            interimTranscript += transcript;
          }
        }

        chatInput.value = [
          speechBaseText,
          speechFinalText.trim(),
          interimTranscript.trim()
        ].filter(Boolean).join(" ");
      };

      recognition.onerror = (event) => {
        let message = "Voice input could not start.";

        if (
          event.error === "not-allowed" ||
          event.error === "service-not-allowed"
        ) {
          message =
            "Microphone permission was denied. Check browser permissions.";
        } else if (event.error === "no-speech") {
          message = "No speech detected. Try speaking again.";
        } else if (event.error === "network") {
          message =
            "Speech recognition needs a working internet connection.";
        }

        setVoiceStatus(message);
      };

      recognition.onend = () => {
        isListening = false;
        updateMicButton();

        if (
          $("voiceStatus")?.textContent ===
          "Listening... Speak now."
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
        console.warn(
          "SENTRA AI: Could not stop recognition.",
          error
        );
      }
    }

    isListening = false;
    updateMicButton();
  }

  /* =========================================
     AI VOICE RESPONSE
  ========================================= */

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
        message.content.trim()
      );

    if (!latestReply) {
      setVoiceStatus(
        "There is no AI response to read yet."
      );
      return;
    }

    stopSpeaking();

    const utterance =
      new SpeechSynthesisUtterance(latestReply.content);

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
      setVoiceStatus(
        "Could not play the voice response."
      );
    };

    window.speechSynthesis.speak(utterance);
  }

  function stopSpeaking() {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }

  /* =========================================
     CHAT MESSAGES
  ========================================= */

  function addMessage(role, content, imageData = null) {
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

    if (imageData) {
      const image = document.createElement("img");

      image.className = "sentra-message-image";
      image.src = imageData;
      image.alt = "Image attached to this message";

      messageContent.appendChild(image);
    }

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

    const message = document.createElement("div");
    message.className = "sentra-message";

    const avatar = document.createElement("div");
    avatar.className = "message-avatar";
    avatar.textContent = "S";

    const content = document.createElement("div");
    content.className = "message-content";

    const paragraph = document.createElement("p");
    paragraph.textContent =
      "Hello! I'm SENTRA AI. How can I help you today?";

    content.appendChild(paragraph);
    message.append(avatar, content);

    chatMessages.appendChild(message);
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

  /* =========================================
     IDENTITY ANSWERS
  ========================================= */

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
      return "My owner and founder is Aarush Khandare. I am SENTRA AI, developed under AEQIRO Technologies.";
    }

    if (
      /\b(who are you|what are you|your name|name of this ai|which ai are you)\b/
        .test(text)
    ) {
      return "I am SENTRA AI, your intelligent AI assistant, developed under AEQIRO Technologies.";
    }

    if (
      (
        text.includes("which company") ||
        text.includes("what company") ||
        text.includes("company name")
      ) &&
      (text.includes("you") || text.includes("sentra"))
    ) {
      return "I am developed under AEQIRO Technologies. My owner and founder is Aarush Khandare.";
    }

    return null;
  }

  /* =========================================
     CHAT WORKSPACE
  ========================================= */

  function renderChat() {
    stopListening();
    stopSpeaking();

    ensureHistoryPanel();
    addAttachmentStyles();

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

    featureContent.replaceChildren();

    const workspace = document.createElement("div");
    workspace.className = "chat-workspace";

    workspace.innerHTML = `
      <div class="chat-header">
        <div>
          <h1>SENTRA AI</h1>
          <p>Your intelligent workspace</p>
        </div>
        <button id="newChatButton" type="button">
          + New Chat
        </button>
      </div>

      <div class="chat-messages" id="chatMessages"></div>

      <div class="sentra-attachment-preview"
        id="sentraAttachmentPreview"
        aria-live="polite"></div>

      <input type="file"
        id="sentraImageInput"
        accept="image/jpeg,image/png,image/webp"
        hidden />

      <div class="chat-input-area">

        <button id="sentraAttachButton"
          class="sentra-attachment-button"
          type="button"
          title="Attach an image"
          aria-label="Attach an image">📎</button>

        <textarea id="chatInput"
          placeholder="Message SENTRA AI..."
          rows="1"></textarea>

        <button id="micButton" type="button"
          aria-label="Start voice input"
          title="Start voice input">Mic</button>

        <button id="sendButton" type="button">Send</button>

        <button id="speakButton" type="button"
          aria-label="Read latest AI response"
          title="Read latest AI response">Speak</button>

        <button id="stopSpeakingButton" type="button"
          aria-label="Stop voice response"
          title="Stop voice response">Stop</button>
      </div>

      <p id="voiceStatus" class="voice-status"
        role="status" aria-live="polite"></p>

      <p class="chat-disclaimer">
        SENTRA AI can make mistakes. Verify important information.
      </p>
    `;

    featureContent.appendChild(workspace);

    restoreMessages();
    renderHistoryList();

    const chatInput = $("chatInput");
    const sendButton = $("sendButton");
    const fileInput = $("sentraImageInput");

    $("newChatButton")?.addEventListener(
      "click",
      startNewChat
    );

    sendButton?.addEventListener(
      "click",
      sendMessage
    );

    $("micButton")?.addEventListener(
      "click",
      startListening
    );

    $("sentraAttachButton")?.addEventListener("click", () => {
      if (isSending) return;
      fileInput?.click();
    });

    fileInput?.addEventListener("change", (event) => {
      const file = event.target.files?.[0];

      if (file) selectImageFile(file);
    });

    $("speakButton")?.addEventListener(
      "click",
      speakLatestReply
    );

    $("stopSpeakingButton")?.addEventListener("click", () => {
      stopSpeaking();
      setVoiceStatus("Voice playback stopped.");
    });

    chatInput?.addEventListener("keydown", (event) => {
      if (
        event.key === "Enter" &&
        !event.shiftKey
      ) {
        event.preventDefault();
        sendMessage();
      }
    });

    if (selectedImage) {
      renderAttachmentPreview();
    }
  }

  /* =========================================
     IMAGE WORKSPACE STYLES
  ========================================= */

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
        border: 1px solid rgba(0,229,255,.18);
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
        border: 1px solid rgba(0,229,255,.25);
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
        background: rgba(0,229,255,.1);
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

  /* =========================================
     IMAGE WORKSPACE
  ========================================= */

  function renderImageWorkspace() {
    addImageWorkspaceStyles();

    featureContent.replaceChildren();

    const workspace = document.createElement("div");
    workspace.className = "sentra-image-workspace";

    workspace.innerHTML = `
      <div class="sentra-image-header">
        <h1>AI Image Studio</h1>
        <p>Turn your imagination into visuals.</p>
      </div>

      <div class="sentra-image-panel">

        <label for="sentraImagePrompt">
          Describe the image you want to create
        </label>

        <textarea id="sentraImagePrompt"
          rows="4"
          maxlength="2000"
          placeholder="Example: A futuristic city at night, glowing blue lights, cinematic atmosphere..."></textarea>

        <div class="sentra-image-actions">
          <button id="sentraGenerateButton" type="button">
            Generate Image
          </button>
        </div>

        <p id="sentraImageStatus"
          role="status"
          aria-live="polite">
          Ready to generate an image.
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
    `;

    featureContent.appendChild(workspace);

    const generateButton = $("sentraGenerateButton");
    const promptInput = $("sentraImagePrompt");
    const status = $("sentraImageStatus");

    generateButton?.addEventListener("click", async () => {
      const prompt = promptInput?.value.trim();

      if (!prompt) {
        status.textContent =
          "Please describe the image first.";
        return;
      }

      if (!IMAGE_GENERATION_ENABLED) {
        status.textContent =
          "Image generation is disabled.";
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

        if (
          typeof imageData !== "string" ||
          !imageData.startsWith("data:image/")
        ) {
          throw new Error(
            "The server returned an invalid image."
          );
        }

        const result = $("sentraImageResult");

        if (!result) return;

        result.replaceChildren();

        const image = document.createElement("img");

        image.src = imageData;
        image.alt = "Image generated by SENTRA AI";

        result.appendChild(image);

        status.textContent = "Your image is ready.";

      } catch (error) {
        console.error(
          "SENTRA image generation error:",
          error
        );

        status.textContent =
          error.message || "Image generation failed.";

      } finally {
        generateButton.disabled = false;
      }
    });
  }

  /* =========================================
     SEND MESSAGE
  ========================================= */

  async function sendMessage() {
    if (isSending) return;

    const chatInput = $("chatInput");
    const sendButton = $("sendButton");

    if (!chatInput || !sendButton) return;

    const userMessage = chatInput.value.trim();

    if (!userMessage && !selectedImage) return;

    const conversation = getActiveConversation();

    if (!conversation) return;

    stopListening();
    stopSpeaking();

    isSending = true;

    sendButton.disabled = true;
    chatInput.disabled = true;

    const imageForMessage = selectedImage
      ? selectedImage.data
      : null;

    const question = userMessage ||
      "Please describe this image.";

    addMessage("user", question, imageForMessage);

    conversationHistory.push({
      role: "user",
      content: question
    });

    updateConversationTitle(question);
    saveCurrentConversation();

    chatInput.value = "";
    clearSelectedImage();

    const loadingMessage = addMessage(
      "assistant",
      "SENTRA AI is thinking..."
    );

    const replyElement =
      loadingMessage?.querySelector("p");

    try {
      let reply;

      if (imageForMessage) {
        if (!IMAGE_UNDERSTANDING_ENABLED) {
          reply =
            "Image understanding is currently disabled. Your image was not sent to the AI service.";
        } else {
          if (
            !window.SentraAPI ||
            typeof window.SentraAPI.understandImage !== "function"
          ) {
            throw new Error(
              "Image understanding service is not available."
            );
          }

          reply = await window.SentraAPI.understandImage(
            imageForMessage,
            question
          );
        }

      } else {
        const identityAnswer =
          getIdentityAnswer(userMessage);

        if (identityAnswer) {
          reply = identityAnswer;

        } else {
          if (
            !window.SentraAPI ||
            typeof window.SentraAPI.sendMessage !== "function"
          ) {
            throw new Error(
              "SENTRA AI API is not available."
            );
          }

          reply = await window.SentraAPI.sendMessage(
            conversationHistory.slice(-20)
          );
        }
      }

      if (
        typeof reply !== "string" ||
        !reply.trim()
      ) {
        throw new Error(
          "The AI returned an empty response."
        );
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
          "Request failed: " +
          (error.message || "Please try again.");
      }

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

  /* =========================================
     PAGE NAVIGATION
  ========================================= */

  function openPage(feature) {
    if (!window.SentraFeatures?.featureDetails?.[feature]) {
      console.warn("Unknown SENTRA feature:", feature);
      return;
    }

    if (isSending) return;

    if (homePage) {
      homePage.style.display = "none";
    }

    if (featurePage) {
      featurePage.hidden = false;
      featurePage.style.display = "";
    }

    updateActiveNavigation(feature);

    if (feature === "chat") {
      renderChat();

    } else {
      stopListening();
      stopSpeaking();
      clearSelectedImage();

      if (feature === "image") {
        renderImageWorkspace();

      } else if (featureContent) {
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
    if (isSending) return;

    stopListening();
    stopSpeaking();
    clearSelectedImage();

    if (featurePage) {
      featurePage.hidden = true;
      featurePage.style.display = "none";
    }

    if (homePage) {
      homePage.style.display = "";
    }

    if (featureContent) {
      featureContent.replaceChildren();
    }

    updateActiveNavigation("home");

    closeSidebar();
    window.scrollTo(0, 0);
  }

  backHome?.addEventListener("click", showHome);

  /* =========================================
     ALL NAVIGATION BUTTONS
  ========================================= */

  document.addEventListener("click", (event) => {
    const target = event.target;

    if (!(target instanceof Element)) return;

    const action = target.closest("[data-page]");

    if (!action) return;

    const feature = action.dataset.page;

    if (!feature) return;

    event.preventDefault();

    if (feature === "home") {
      showHome();
    } else {
      openPage(feature);
    }
  });

  /* =========================================
     KEYBOARD SUPPORT
  ========================================= */

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeSidebar();
    }
  });

  /* =========================================
     INITIALIZATION
  ========================================= */

  function initializeSentraAI() {
    loadConversations();

    ensureHistoryPanel();
    renderHistoryList();

    closeSidebar();
    updateActiveNavigation("home");

    if (featurePage) {
      featurePage.hidden = true;
      featurePage.style.display = "none";
    }

    if (homePage) {
      homePage.style.display = "";
    }

    console.log("SENTRA AI V2 initialized.");

    console.log(
      "Image generation enabled:",
      IMAGE_GENERATION_ENABLED
    );

    console.log(
      "Image understanding enabled:",
      IMAGE_UNDERSTANDING_ENABLED
    );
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
