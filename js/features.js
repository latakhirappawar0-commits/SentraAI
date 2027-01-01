
/* =====================================================
   SENTRA AI V2 — Feature Workspace Definitions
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

    code: {
      title: "Write Code",
      description: "Build and understand code."
    },

    study: {
      title: "Study Helper",
      description: "Learn and understand new topics."
    },

    tools: {
      title: "AI Tools",
      description: "Explore useful AI tools."
    },

    explore: {
      title: "Explore",
      description: "Explore the SENTRA AI workspace."
    },

    analytics: {
      title: "Analytics",
      description: "Workspace analytics."
    },

    settings: {
      title: "Settings",
      description: "Manage your preferences."
    },

    help: {
      title: "Help Center",
      description: "Get help using SENTRA AI."
    },

    history: {
      title: "Chat History",
      description: "View and continue your previous conversations."
    }
  });

  function renderPlaceholder(feature, container) {
    if (!container) return;

    const details = featureDetails[feature];
    if (!details) return;

    const wrapper = document.createElement("div");
    wrapper.className = "feature-placeholder";

    const heading = document.createElement("h2");
    heading.textContent = details.title;

    const description = document.createElement("p");
    description.textContent = details.description;

    const status = document.createElement("p");
    status.className = "feature-status";

    status.textContent =
      feature === "history"
        ? "Your saved conversations are available in the Chat History section of the sidebar."
        : "This workspace is under development.";

    wrapper.append(heading, description, status);

    container.replaceChildren(wrapper);
  }

  window.SentraFeatures = Object.freeze({
    featureDetails,
    renderPlaceholder
  });

})();
