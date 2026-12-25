const photoInput = document.querySelector("#photo-input");
const dropZone = document.querySelector("#drop-zone");
const chooseButton = document.querySelector("#choose-button");
const imageButton = document.querySelector("#image-button");
const photoAction = document.querySelector("#photo-action");
const textAction = document.querySelector("#text-action");
const shortcutsToggle = document.querySelector("#shortcuts-toggle");
const newChatButton = document.querySelector("#new-chat");
const photoInputPanel = document.querySelector("#photo-input-panel");
const uploadPlaceholder = document.querySelector("#upload-placeholder");
const imagePreview = document.querySelector("#image-preview");
const previewImage = document.querySelector("#preview-image");
const fileName = document.querySelector("#file-name");
const uploadMessage = document.querySelector("#upload-message");
const removeButton = document.querySelector("#remove-button");
const questionInput = document.querySelector("#question-input");
const questionLabel = document.querySelector("#question-label");
const questionRequirement = document.querySelector("#question-requirement");
const consentInput = document.querySelector("#photo-consent");
const consentCopy = document.querySelector("#consent-copy");
const turnstileWrap = document.querySelector("#turnstile-wrap");
const turnstileWidget = document.querySelector("#turnstile-widget");
const explainButton = document.querySelector("#explain-button");
const explainLabel = document.querySelector("#explain-label");
const aiStatus = document.querySelector("#ai-status");
const servicePill = document.querySelector("#service-pill");
const serviceLabel = document.querySelector("#service-label");
const sampleAnswer = document.querySelector("#sample-answer");
const answerCard = document.querySelector("#answer-card");
const aiAnswer = document.querySelector("#ai-answer");
const aiAnswerText = document.querySelector("#ai-answer-text");

const supportedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const maxFileSize = 10 * 1024 * 1024;
let previewUrl = null;
let selectedFile = null;
let aiReady = false;
let turnstileToken = null;
let turnstileWidgetId = null;
let isAnalyzing = false;
let currentMode = "text";

function showMessage(message, kind = "error") {
  uploadMessage.textContent = message;
  uploadMessage.classList.toggle("is-success", kind === "success");
}

function setAIStatus(message, kind = "") {
  aiStatus.textContent = message;
  aiStatus.classList.toggle("is-error", kind === "error");
  aiStatus.classList.toggle("is-success", kind === "success");
}

function updateControls() {
  const hasInput = currentMode === "photo" ? Boolean(selectedFile) : Boolean(questionInput.value.trim());
  explainButton.disabled = !(
    aiReady &&
    hasInput &&
    consentInput.checked &&
    turnstileToken &&
    !isAnalyzing
  );
  chooseButton.disabled = isAnalyzing;
  imageButton.disabled = isAnalyzing;
  photoAction.disabled = isAnalyzing;
  textAction.disabled = isAnalyzing;
  photoInput.disabled = isAnalyzing;
  removeButton.disabled = isAnalyzing;
  dropZone.setAttribute("aria-disabled", String(isAnalyzing));
  chooseButton.setAttribute("aria-expanded", String(!photoInputPanel.hidden));
}

function setMode(mode) {
  if (mode === currentMode) {
    return;
  }

  currentMode = mode;
  photoInputPanel.hidden = mode !== "photo";
  questionLabel.textContent = mode === "text" ? "Your question" : "Question about your photo";
  questionRequirement.textContent = mode === "text" ? "REQUIRED" : "OPTIONAL";
  questionInput.required = mode === "text";
  questionInput.placeholder = mode === "text"
    ? "Message XMART AI..."
    : "Ask a question about your photo...";
  consentInput.checked = false;
  consentCopy.textContent = mode === "text"
    ? "I agree to send my question to Cloudflare-hosted AI. Do not include private or sensitive information."
    : "I agree to send my photo and question to Cloudflare-hosted AI. Do not include private or sensitive photos.";
  explainLabel.textContent = mode === "text" ? "Send question" : "Send photo question";
  explainButton.setAttribute("aria-label", mode === "text" ? "Send question to XMART AI" : "Send photo question to XMART AI");
  turnstileToken = null;
  resetAnswer();

  if (turnstileWidgetId !== null && window.turnstile) {
    window.turnstile.reset(turnstileWidgetId);
  }

  if (aiReady) {
    setAIStatus(mode === "text"
      ? "Sawal likho, consent do aur security check complete karo."
      : "Photo select karo, consent do aur security check complete karo.");
  }

  updateControls();
}

function resetAnswer() {
  sampleAnswer.hidden = false;
  aiAnswer.hidden = true;
  answerCard.hidden = true;
  aiAnswerText.textContent = "";
}

function clearPreview() {
  if (previewUrl) {
    URL.revokeObjectURL(previewUrl);
    previewUrl = null;
  }

  selectedFile = null;
  previewImage.removeAttribute("src");
  fileName.textContent = "";
  imagePreview.hidden = true;
  uploadPlaceholder.hidden = false;
  removeButton.hidden = true;
  photoInput.value = "";
  consentInput.checked = false;
  resetAnswer();
  updateControls();
}

function displayPhoto(file) {
  showMessage("");

  if (!supportedTypes.has(file.type)) {
    showMessage("JPG, PNG ya WEBP photo chuno.");
    return;
  }

  if (file.size > maxFileSize) {
    showMessage("Photo 10 MB se chhoti honi chahiye.");
    return;
  }

  clearPreview();
  selectedFile = file;
  previewUrl = URL.createObjectURL(file);
  previewImage.src = previewUrl;
  fileName.textContent = file.name;
  uploadPlaceholder.hidden = true;
  imagePreview.hidden = false;
  removeButton.hidden = false;
  setAIStatus("Photo attached. Give consent and complete the security check to continue.");
  updateControls();
}

function loadTurnstileScript() {
  if (window.turnstile) {
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.defer = true;
    script.onload = resolve;
    script.onerror = () => reject(new Error("Cloudflare security check load nahi hua."));
    document.head.append(script);
  });
}

async function initializeAI() {
  try {
    const response = await fetch("/api/config", { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`AI setup endpoint returned ${response.status}.`);
    }

    const config = await response.json();
    if (!config.aiReady || !config.turnstileSiteKey) {
      serviceLabel.textContent = "AI SETUP NEEDED";
      servicePill.setAttribute("aria-label", "AI setup needed");
      setAIStatus("AI service is not configured yet. Check the Cloudflare setup.", "error");
      return;
    }

    await loadTurnstileScript();
    aiReady = true;
    serviceLabel.textContent = "AI READY";
    servicePill.setAttribute("aria-label", "AI ready");
    servicePill.classList.add("is-ready");
    turnstileWrap.hidden = false;
    turnstileWidgetId = window.turnstile.render(turnstileWidget, {
      sitekey: config.turnstileSiteKey,
      theme: "dark",
      action: "photo_explain",
      callback(token) {
        turnstileToken = token;
        setAIStatus("Security check complete. You can send your question.");
        updateControls();
      },
      "expired-callback"() {
        turnstileToken = null;
        setAIStatus("Security check expired. Please verify again.", "error");
        updateControls();
      },
      "error-callback"() {
        turnstileToken = null;
        setAIStatus("Security check failed. Reload the page and try again.", "error");
        updateControls();
      },
    });
    setAIStatus("Write a question or attach a photo, give consent, then complete the security check.");
  } catch (error) {
    console.error("Could not initialize the AI service:", error);
    serviceLabel.textContent = "AI UNAVAILABLE";
    servicePill.setAttribute("aria-label", "AI unavailable");
    setAIStatus("AI is unavailable. Check the Cloudflare deployment and settings.", "error");
  }

  updateControls();
}

function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => {
      if (typeof reader.result !== "string") {
        reject(new Error("Photo read nahi ho paayi."));
        return;
      }

      const separator = reader.result.indexOf(",");
      if (separator < 0) {
        reject(new Error("Photo format read nahi ho paaya."));
        return;
      }

      resolve(reader.result.slice(separator + 1));
    });
    reader.addEventListener("error", () => reject(new Error("Photo read nahi ho paayi.")));
    reader.readAsDataURL(file);
  });
}

async function submitQuestion() {
  const file = currentMode === "photo" ? selectedFile : null;
  const question = questionInput.value.trim();

  if ((!file && (currentMode !== "text" || !question)) || !consentInput.checked || !turnstileToken || !aiReady) {
    return;
  }

  isAnalyzing = true;
  explainLabel.textContent = "Sending question";
  setAIStatus(file ? "Sending your photo to XMART AI..." : "XMART AI is preparing your answer...");
  updateControls();

  try {
    const requestBody = {
      consent: true,
      question,
      turnstileToken,
    };

    if (file) {
      requestBody.imageBase64 = await readFileAsBase64(file);
      requestBody.mimeType = file.type;
    }

    const response = await fetch("/api/explain", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      body: JSON.stringify(requestBody),
    });
    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "AI se jawab nahi mila. Dobara try karo.");
    }

    if (typeof result.answer !== "string" || !result.answer.trim()) {
      throw new Error("AI ka jawab khaali tha. Photo clear karke phir try karo.");
    }

    aiAnswerText.textContent = result.answer.trim();
    sampleAnswer.hidden = true;
    aiAnswer.hidden = false;
    answerCard.hidden = false;
    setAIStatus("Answer received. Ask a follow-up if anything is unclear.", "success");
  } catch (error) {
    console.error("Photo explanation failed:", error);
    setAIStatus(error instanceof Error ? error.message : "AI request fail hua. Dobara try karo.", "error");
  } finally {
    isAnalyzing = false;
    turnstileToken = null;
    explainLabel.textContent = currentMode === "text" ? "Send question" : "Send photo question";
    if (turnstileWidgetId !== null && window.turnstile) {
      window.turnstile.reset(turnstileWidgetId);
    }
    updateControls();
  }
}

chooseButton.addEventListener("click", () => {
  if (currentMode !== "photo") {
    setMode("photo");
  } else {
    photoInputPanel.hidden = !photoInputPanel.hidden;
  }
  updateControls();
  if (!photoInputPanel.hidden) {
    dropZone.focus();
  }
});

photoAction.addEventListener("click", () => {
  setMode("text");
  questionInput.placeholder = "Message XMART AI...";
  questionInput.focus();
});

textAction.addEventListener("click", () => {
  setMode("text");
  questionInput.placeholder = "What would you like ideas about?";
  questionInput.focus();
});

imageButton.addEventListener("click", () => {
  setMode("photo");
  photoInput.click();
});

shortcutsToggle.addEventListener("click", () => {
  const isExpanded = shortcutsToggle.getAttribute("aria-expanded") === "true";
  shortcutsToggle.setAttribute("aria-expanded", String(!isExpanded));
  shortcutsToggle.setAttribute("aria-label", isExpanded ? "Show study shortcuts" : "Hide study shortcuts");
  document.querySelector("#suggestion-grid").hidden = isExpanded;
});

newChatButton.addEventListener("click", () => {
  setMode("text");
  questionInput.value = "";
  clearPreview();
  consentInput.checked = false;
  turnstileToken = null;
  if (turnstileWidgetId !== null && window.turnstile) {
    window.turnstile.reset(turnstileWidgetId);
  }
  questionInput.placeholder = "Message XMART AI...";
  setAIStatus(aiReady
    ? "Write a question or attach a photo to get started."
    : "AI is unavailable. Check the Cloudflare deployment and settings.",
  aiReady ? "" : "error");
  questionInput.focus();
});

photoInput.addEventListener("change", () => {
  const [file] = photoInput.files;
  if (file) {
    displayPhoto(file);
  }
});

dropZone.addEventListener("click", (event) => {
  if (!isAnalyzing && event.target !== chooseButton) {
    photoInput.click();
  }
});

dropZone.addEventListener("keydown", (event) => {
  if (!isAnalyzing && event.target === dropZone && (event.key === "Enter" || event.key === " ")) {
    event.preventDefault();
    photoInput.click();
  }
});

dropZone.addEventListener("dragover", (event) => {
  if (isAnalyzing) {
    return;
  }
  event.preventDefault();
  dropZone.classList.add("is-dragging");
});

dropZone.addEventListener("dragleave", (event) => {
  if (!dropZone.contains(event.relatedTarget)) {
    dropZone.classList.remove("is-dragging");
  }
});

dropZone.addEventListener("drop", (event) => {
  event.preventDefault();
  dropZone.classList.remove("is-dragging");
  if (isAnalyzing) {
    return;
  }
  const [file] = event.dataTransfer.files;

  if (file) {
    displayPhoto(file);
  }
});

questionInput.addEventListener("input", updateControls);
consentInput.addEventListener("change", updateControls);
explainButton.addEventListener("click", submitQuestion);
questionInput.addEventListener("keydown", (event) => {
  if (event.ctrlKey && event.key === "Enter") {
    event.preventDefault();
    submitQuestion();
  }
});

removeButton.addEventListener("click", () => {
  clearPreview();
  showMessage("Photo hata di gayi.", "success");
  setAIStatus("Photo remove ho gayi.");
});

window.addEventListener("pagehide", () => {
  if (previewUrl) {
    URL.revokeObjectURL(previewUrl);
  }
});

initializeAI();
