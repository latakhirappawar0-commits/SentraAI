/* SENTRA AI V2 — feature workspace definitions */
(function () {
  "use strict";

  const featureDetails = {
    chat: { title: "Start Chat", description: "Chat with SENTRA AI." },
    image: { title: "Generate Image", description: "Create images using AI." },
    code: { title: "Write Code", description: "Build and understand code." },
    study: { title: "Study Helper", description: "Learn and understand new topics." },
    tools: { title: "AI Tools", description: "Explore useful AI tools." },
    explore: { title: "Explore", description: "Explore the SENTRA AI workspace." },
    analytics: { title: "Analytics", description: "Workspace analytics." },
    settings: { title: "Settings", description: "Manage your preferences." },
    help: { title: "Help Center", description: "Get help using SENTRA AI." }
  };

  function renderPlaceholder(feature, container) {
    const details = featureDetails[feature];
    if (!details || !container) return;
    container.innerHTML = `
      <div class="feature-placeholder">
        <h2>${details.title}</h2>
        <p>${details.description}</p>
        <p>This workspace is under development.</p>
      </div>`;
  }

  window.SentraFeatures = { featureDetails, renderPlaceholder };
})();
