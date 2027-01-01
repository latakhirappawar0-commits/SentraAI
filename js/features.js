/* =====================================================
   SENTRA AI V1.0 — Feature Workspace Definitions
   Developed by AEQIRO Technologies
===================================================== */

(function () {
  "use strict";

  const featureDetails = Object.freeze({
    chat: {
      title: "Start Chat",
      description: "Chat with SENTRA AI."
    },
    image: {
      title: "Generate Image",
      description: "Create images using AI."
    },
    understanding: {
      title: "Image Understanding",
      description: "Check the availability of image analysis in SENTRA AI."
    },
    code: {
      title: "Code Workspace",
      description: "Code Assistant is planned for a future SENTRA AI update."
    },
    study: {
      title: "Study Helper",
      description: "Study Helper is planned for a future SENTRA AI update."
    },
    tools: {
      title: "AI Tools",
      description: "A focused directory for current and upcoming SENTRA AI tools."
    },
    explore: {
      title: "Explore SENTRA",
      description: "Explore the tools currently available in your AI workspace."
    },
    analytics: {
      title: "Workspace Analytics",
      description: "Workspace analytics are planned for a future update."
    },
    settings: {
      title: "Settings",
      description: "Workspace preferences will be available in a future update."
    },
    help: {
      title: "Help Center",
      description: "Quick guidance for the currently available SENTRA AI features."
    },
    history: {
      title: "Chat History",
      description: "View and continue your previous conversations."
    }
  });

  function createAction(label, page, className) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = className;
    button.dataset.page = page;
    button.textContent = label;
    return button;
  }

  function renderPlaceholder(feature, container) {
    if (!container) return;

    const details = featureDetails[feature];
    if (!details) return;

    const wrapper = document.createElement("section");
    wrapper.className = "feature-placeholder feature-coming-soon";
    wrapper.setAttribute("aria-labelledby", "featureWorkspaceTitle");

    const eyebrow = document.createElement("span");
    eyebrow.className = "feature-placeholder-eyebrow";
    eyebrow.textContent = "SENTRA AI WORKSPACE";

    const heading = document.createElement("h2");
    heading.id = "featureWorkspaceTitle";
    heading.textContent = details.title;

    const description = document.createElement("p");
    description.textContent = details.description;

    const status = document.createElement("div");
    status.className = "feature-status";
    status.setAttribute("role", "status");
    status.textContent = feature === "understanding"
      ? "Image Understanding is currently unavailable because its server feature flag is off. No image analysis request will be sent."
      : "This workspace is not available yet. Use one of the active tools below in the meantime.";

    const actions = document.createElement("div");
    actions.className = "feature-launch-grid";
    actions.append(
      createAction("Open AI Chat", "chat", "feature-launch-card"),
      createAction("Open Image Studio", "image", "feature-launch-card")
    );

    const note = document.createElement("p");
    note.className = "feature-placeholder-note";
    note.textContent = feature === "understanding"
      ? "Availability: disabled. Image uploads are not processed in this workspace."
      : "Available now: AI Chat, saved conversations and Image Generation. Other workspaces will be enabled in later updates.";

    wrapper.append(eyebrow, heading, description, status, actions, note);
    container.replaceChildren(wrapper);
  }

  window.SentraFeatures = Object.freeze({
    featureDetails,
    renderPlaceholder
  });
})();
