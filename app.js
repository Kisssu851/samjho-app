const photoInput = document.querySelector("#photo-input");
const dropZone = document.querySelector("#drop-zone");
const chooseButton = document.querySelector("#choose-button");
const photoAction = document.querySelector("#photo-action");
const textAction = document.querySelector("#text-action");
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
let currentMode = "photo";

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
  photoAction.disabled = isAnalyzing;
  textAction.disabled = isAnalyzing;
  photoInput.disabled = isAnalyzing;
  removeButton.disabled = isAnalyzing;
  dropZone.setAttribute("aria-disabled", String(isAnalyzing));
}

function setMode(mode) {
  if (mode === currentMode) {
    return;
  }

  currentMode = mode;
  photoInputPanel.hidden = mode !== "photo";
  photoAction.setAttribute("aria-pressed", String(mode === "photo"));
  textAction.setAttribute("aria-pressed", String(mode === "text"));
  questionLabel.textContent = mode === "text" ? "Apna sawaal likho" : "Is photo ke baare mein kuch poochna hai?";
  questionRequirement.textContent = mode === "text" ? "REQUIRED" : "OPTIONAL";
  questionInput.required = mode === "text";
  questionInput.placeholder = mode === "text"
    ? "Jaise: photosynthesis ko simple Hindi mein samjhao"
    : "Jaise: ise simple Hindi mein step-by-step samjhao";
  consentInput.checked = false;
  consentCopy.textContent = mode === "text"
    ? "Samajh gaya: mera likha hua sawal Cloudflare-hosted AI ko bheja jayega. Private ya sensitive jaankari mat likho."
    : "Samajh gaya: photo aur sawal Cloudflare-hosted AI ko process karne bheje jayenge. Personal ya private photo mat bhejo.";
  explainLabel.textContent = mode === "text" ? "Text se poochho" : "AI se samjhao";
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
  setAIStatus("Photo choose ho gayi. AI se samjhane ke liye consent do aur security check poora karo.");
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
      setAIStatus("AI service abhi configure nahi hai. Cloudflare setup ke baad yahan se photo samjha paoge.", "error");
      return;
    }

    await loadTurnstileScript();
    aiReady = true;
    serviceLabel.textContent = "AI READY";
    servicePill.classList.add("is-ready");
    turnstileWrap.hidden = false;
    turnstileWidgetId = window.turnstile.render(turnstileWidget, {
      sitekey: config.turnstileSiteKey,
      theme: "dark",
      action: "photo_explain",
      callback(token) {
        turnstileToken = token;
        setAIStatus("Security check complete. Ab photo bhej sakte ho.");
        updateControls();
      },
      "expired-callback"() {
        turnstileToken = null;
        setAIStatus("Security check expire ho gaya. Dobara verify karo.", "error");
        updateControls();
      },
      "error-callback"() {
        turnstileToken = null;
        setAIStatus("Security check mein problem aayi. Page reload karke phir try karo.", "error");
        updateControls();
      },
    });
    setAIStatus("Sawal likho ya photo select karo, consent do, phir security check complete karo.");
  } catch (error) {
    console.error("Could not initialize the AI service:", error);
    serviceLabel.textContent = "AI UNAVAILABLE";
    setAIStatus("AI backend abhi available nahi. Cloudflare deployment aur settings check karo.", "error");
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
  explainLabel.textContent = "Samjha rahe hain...";
  setAIStatus(file ? "Photo AI ko bhejkar jawab taiyar ho raha hai. Thoda wait karo." : "Sawal AI ko bhejkar jawab taiyar ho raha hai. Thoda wait karo.");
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
    setAIStatus("Jawab mil gaya. Samajh na aaye to apna sawal badal kar poochho.", "success");
  } catch (error) {
    console.error("Photo explanation failed:", error);
    setAIStatus(error instanceof Error ? error.message : "AI request fail hua. Dobara try karo.", "error");
  } finally {
    isAnalyzing = false;
    turnstileToken = null;
    explainLabel.textContent = currentMode === "text" ? "Text se poochho" : "AI se samjhao";
    if (turnstileWidgetId !== null && window.turnstile) {
      window.turnstile.reset(turnstileWidgetId);
    }
    updateControls();
  }
}

chooseButton.addEventListener("click", () => {
  setMode("photo");
  photoInput.click();
});

photoAction.addEventListener("click", () => {
  setMode("photo");
  photoInput.click();
});

textAction.addEventListener("click", () => {
  setMode("text");
  document.querySelector(".study-column").scrollIntoView({ behavior: "smooth", block: "start" });
  questionInput.focus({ preventScroll: true });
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
