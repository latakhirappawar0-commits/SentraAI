/* =====================================================
   SENTRA AI V1.0 — Feature Workspace Definitions
   Developed by AEQIRO Technologies
===================================================== */

(function () {
  "use strict";

  const featureDetails = Object.freeze({
    understanding: {
      title: "Image Understanding",
      eyebrow: "IMAGE TOOLS",
      description: "Ask questions about an image and get a clear explanation.",
      status: "Currently disabled",
      statusType: "disabled",
      detail: "The image-analysis server feature flag is off. SENTRA AI will not upload or process images from this workspace.",
      note: "Image Generation is available now. Image Understanding will be enabled only after its backend is configured and tested.",
      actions: [["Open Image Studio", "image"], ["Open AI Chat", "chat"]]
    },
    code: {
      title: "Code Assistant",
      eyebrow: "BUILD & DEVELOP",
      description: "A dedicated space for code explanations, debugging and development help.",
      status: "Planned for a future update",
      statusType: "planned",
      detail: "This workspace is not connected to a coding workflow yet. No code execution or repository changes happen here.",
      note: "For now, you can ask general programming questions in AI Chat.",
      actions: [["Ask in AI Chat", "chat"], ["Explore tools", "explore"]]
    },
    study: {
      title: "Study Helper",
      eyebrow: "LEARN & PRACTISE",
      description: "A focused learning space for explanations, revision and practice.",
      status: "Planned for a future update",
      statusType: "planned",
      detail: "Dedicated study tools are still being developed. This page does not currently create tests, track marks or save study plans.",
      note: "You can use AI Chat for topic explanations and learning questions.",
      actions: [["Start learning in Chat", "chat"], ["Explore tools", "explore"]]
    },
    history: {
      title: "Chat History",
      eyebrow: "YOUR CONVERSATIONS",
      description: "Return to a saved conversation or review your recent chats.",
      status: "Available",
      statusType: "active",
      detail: "Your conversations are stored locally in this browser. Select a conversation to continue where you left off.",
      note: "Clearing this browser's site data may remove locally stored conversations.",
      actions: [["Start a new chat", "chat"], ["Back to Home", "home"]]
    },
    explore: {
      title: "Explore SENTRA",
      eyebrow: "YOUR TOOL DIRECTORY",
      description: "A simple overview of the tools currently available in SENTRA AI.",
      status: "2 active tools",
      statusType: "active",
      detail: "Choose an available workspace below. Features marked as planned are not active yet.",
      note: "More workspaces will appear here as they are built and tested.",
      actions: [["AI Chat", "chat"], ["Image Studio", "image"], ["Chat History", "history"], ["Image Understanding", "understanding"]]
    },
    analytics: {
      title: "Workspace Analytics",
      eyebrow: "ACTIVITY & INSIGHTS",
      description: "A future overview of workspace activity and usage.",
      status: "Planned for a future update",
      statusType: "planned",
      detail: "Analytics are not active yet. SENTRA AI is not displaying estimated or fabricated usage statistics.",
      note: "Your saved conversations remain available in Chat History.",
      actions: [["View Chat History", "history"], ["Open AI Chat", "chat"]]
    },
    settings: {
      title: "Settings",
      eyebrow: "WORKSPACE PREFERENCES",
      description: "Account and workspace preferences will be managed here.",
      status: "Settings panel in development",
      statusType: "planned",
      detail: "Controls for themes, account details and preferences are not available yet. No settings are being changed from this page.",
      note: "The current SENTRA AI interface continues to use its default dark theme.",
      actions: [["Back to Home", "home"], ["Open Help Center", "help"]]
    },
    help: {
      title: "Help & Support",
      eyebrow: "QUICK HELP",
      description: "A quick guide to the features currently available in SENTRA AI.",
      status: "Help guide",
      statusType: "active",
      detail: "AI Chat sends text conversations to the configured SENTRA backend. Image Studio sends an image prompt to the configured image-generation service. Chat History stores conversations in this browser.",
      note: "Image Understanding is currently disabled. Code Assistant, Study Helper and Analytics are planned features.",
      actions: [["Open AI Chat", "chat"], ["Open Image Studio", "image"], ["View Chat History", "history"]]
    }
  });

  function makeElement(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (typeof text === "string") element.textContent = text;
    return element;
  }

  function createAction(label, page) {
    const button = makeElement("button", "feature-launch-card", label);
    button.type = "button";
    button.dataset.page = page;
    return button;
  }

  function renderPlaceholder(feature, container) {
    if (!container) return;

    const details = featureDetails[feature];
    if (!details) return;

    const wrapper = makeElement("section", "feature-placeholder feature-coming-soon");
    wrapper.setAttribute("aria-labelledby", "featureWorkspaceTitle");

    const eyebrow = makeElement("span", "feature-placeholder-eyebrow", details.eyebrow || "SENTRA AI WORKSPACE");
    const heading = makeElement("h2", "", details.title);
    heading.id = "featureWorkspaceTitle";

    const description = makeElement("p", "feature-workspace-description", details.description);

    const status = makeElement("div", "feature-status-pill " + (details.statusType || "planned"), details.status);
    status.setAttribute("role", "status");

    const detail = makeElement("p", "feature-workspace-detail", details.detail);

    const actions = makeElement("div", "feature-launch-grid");
    details.actions.forEach(([label, page]) => {
      actions.appendChild(createAction(label, page));
    });

    const note = makeElement("p", "feature-placeholder-note", details.note);

    wrapper.append(eyebrow, heading, description, status, detail, actions, note);
    container.replaceChildren(wrapper);
  }

  window.SentraFeatures = Object.freeze({
    featureDetails,
    renderPlaceholder
  });
})();
