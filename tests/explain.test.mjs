import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const source = await readFile(new URL("../functions/api/explain.js", import.meta.url), "utf8");
const { onRequestPost } = await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`);

const requestOrigin = "https://study.example";

function createRequest(body) {
  return new Request(`${requestOrigin}/api/explain`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: requestOrigin,
    },
    body: JSON.stringify(body),
  });
}

function createEnv(run) {
  return {
    AI: { run },
    TURNSTILE_SITE_KEY: "test-site-key",
    TURNSTILE_SECRET_KEY: "test-secret",
  };
}

async function withVerifiedTurnstile(runTest) {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json({
    success: true,
    hostname: "study.example",
    action: "photo_explain",
  });

  try {
    await runTest();
  } finally {
    globalThis.fetch = originalFetch;
  }
}

test("sends images to Workers AI as image_url content in the user message", async () => {
  await withVerifiedTurnstile(async () => {
    let modelInput;
    const response = await onRequestPost({
      request: createRequest({
        consent: true,
        question: "Solve karo",
        turnstileToken: "valid-token",
        imageBase64: "aGVsbG8=",
        mimeType: "image/png",
      }),
      env: createEnv(async (_modelId, input) => {
        modelInput = input;
        return { response: "Jawab" };
      }),
    });

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { answer: "Jawab" });
    assert.deepEqual(modelInput.messages.map(({ role }) => role), ["system", "user"]);
    assert.deepEqual(modelInput.messages[1].content, [
      { type: "text", text: "Student ka sawal: Solve karo" },
      {
        type: "image_url",
        image_url: { url: "data:image/png;base64,aGVsbG8=" },
      },
    ]);
    assert.equal("image" in modelInput, false);
    assert.equal("prompt" in modelInput, false);
  });
});

test("sends text-only questions as messages without an image", async () => {
  await withVerifiedTurnstile(async () => {
    let modelInput;
    const response = await onRequestPost({
      request: createRequest({
        consent: true,
        question: "Photosynthesis samjhao",
        turnstileToken: "valid-token",
      }),
      env: createEnv(async (_modelId, input) => {
        modelInput = input;
        return { response: "Explanation" };
      }),
    });

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { answer: "Explanation" });
    assert.deepEqual(modelInput.messages.map(({ role }) => role), ["system", "user"]);
    assert.match(modelInput.messages[1].content, /Photosynthesis samjhao/);
    assert.equal("image" in modelInput, false);
  });
});

test("sends the one-time agreement prompt only after Cloudflare returns error 5016", async () => {
  await withVerifiedTurnstile(async () => {
    const modelInputs = [];
    const response = await onRequestPost({
      request: createRequest({
        consent: true,
        question: "Solve karo",
        turnstileToken: "valid-token",
        imageBase64: "aGVsbG8=",
        mimeType: "image/png",
      }),
      env: createEnv(async (_modelId, input) => {
        modelInputs.push(input);
        if (modelInputs.length === 1) {
          throw new Error("5016: submit the prompt 'agree' before using this model.");
        }
        return { response: "Jawab" };
      }),
    });

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { answer: "Jawab" });
    assert.deepEqual(modelInputs[1], { prompt: "agree" });
    assert.equal(modelInputs.length, 3);
    assert.equal(modelInputs[2].messages[1].content[1].image_url.url, "data:image/png;base64,aGVsbG8=");
  });
});
