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
      description: "Ask questions about an image and understand its contents."
    },
    code: {
      title: "Code Workspace",
      description: "Build, review and understand code with AI assistance."
    },
    study: {
      title: "Study Helper",
      description: "Break down difficult topics and make learning easier."
    },
    tools: {
      title: "AI Tools",
      description: "A focused place for the tools available in SENTRA AI."
    },
    explore: {
      title: "Explore SENTRA",
      description: "Discover the capabilities of your AI workspace."
    },
    analytics: {
      title: "Workspace Analytics",
      description: "A future overview of your SENTRA AI activity."
    },
    settings: {
      title: "Settings",
      description: "Preferences and workspace controls."
    },
    help: {
      title: "Help Center",
      description: "Guidance for using SENTRA AI."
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
      ? "Image Understanding is currently disabled on the server. Image Generation is available in the Image Studio."
      : "This workspace is being developed. The available tools below are ready to use.";

    const actions = document.createElement("div");
    actions.className = "feature-launch-grid";
    actions.append(
      createAction("Open AI Chat", "chat", "feature-launch-card"),
      createAction("Open Image Studio", "image", "feature-launch-card")
    );

    const note = document.createElement("p");
    note.className = "feature-placeholder-note";
    note.textContent = feature === "understanding"
      ? "This screen is informational only; it does not send images or enable analysis."
      : "Your existing chat, saved conversations and image generation remain available.";

    wrapper.append(eyebrow, heading, description, status, actions, note);
    container.replaceChildren(wrapper);
  }

  window.SentraFeatures = Object.freeze({
    featureDetails,
    renderPlaceholder
  });
})();
