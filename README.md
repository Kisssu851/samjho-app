# XMART AI

Think Smart. Ask Anything.

A mobile-friendly study helper that can read a question from a photo and explain it in simple Hindi/Hinglish. The AI route uses Cloudflare Pages Functions with Cloudflare Workers AI; the API is never called directly from browser code.

## What works

- Choose or drag in a JPG, PNG, or WEBP photo (up to 10 MB) and preview it locally.
- Ask a question with text alone or add an optional question to a photo.
- Explicitly consent to sending the question/photo and complete a Cloudflare Turnstile check before analysis.
- Once the Cloudflare backend is configured, the question (and optional photo) is sent to the Llama 3.2 Vision model and its answer replaces the fixed sample.
- The app does not save photos or answers. The model listing currently marks this model as zero-data-retention. Do not send personal, private, or confidential images.

Notes, history, and saved answers are not implemented yet. Without the Cloudflare Functions and AI binding, photo preview still works, while AI stays disabled and the clearly labeled fixed math answer remains a sample.

## Run the static preview

Open `index.html` in a browser, or run a local static server:

```sh
python -m http.server 8000
```

Then open `http://localhost:8000`. A static server does not execute the `/api` functions, so it cannot generate real AI answers.

## Deploy the public AI app

GitHub Pages can only host the static demo. Use Cloudflare Pages so the server-side functions and Workers AI binding are available:

1. Push the project to GitHub. In Cloudflare, open **Workers & Pages → Create application → Pages → Import an existing Git repository**, then select the repository containing this project.
2. Set the production branch to `main`, build command to `exit 0`, and build output directory to `.`. The `functions/` folder must remain at the repository root.
3. In the Pages project, open **Settings → Bindings → Add → Workers AI**. Set the binding name to exactly `AI`, then redeploy.
4. Create a free Cloudflare Turnstile widget for the deployed hostname. In Pages **Settings → Variables and Secrets**, add `TURNSTILE_SITE_KEY` as a variable and `TURNSTILE_SECRET_KEY` as a secret. Set them for production (and preview if needed), then redeploy. Never put the secret in HTML, JavaScript, Git, or a message.
5. In Cloudflare Workers AI, review Meta's license and acceptable-use agreement for the selected model, and confirm the eligibility statement. If the first consented request receives Cloudflare error `5016`, the Pages Function sends the required one-time `prompt: "agree"` request and retries the original question. Only use this automatic step after the account owner has accepted the terms and confirmed eligibility.
6. Open the deployed site. Its status should change to **AI READY** after the binding and Turnstile settings are active.

If a deployment is public, keep Turnstile enabled. It helps reduce automated abuse but is not a guarantee against all quota use.

## Free quota and privacy

Cloudflare currently lists a shared Workers AI free allocation of **10,000 Neurons per day**. If it is exhausted on the free plan, AI requests fail until the quota resets; paid-plan usage above the allocation can incur charges. Quotas, models, terms, and pricing can change, so check the linked provider pages before opening the app to many users.

The page sends the question, and any selected image, only after the user checks the consent box and presses the explain button. It is processed by Cloudflare Workers AI using Meta's `@cf/meta/llama-3.2-11b-vision-instruct` model. The model page currently lists zero data retention; the app itself does not persist the image or question. The UI identifies the model with “Built with Llama 3.2” attribution. AI answers can be wrong, so students should verify important work with course material.

## Local Functions testing

Cloudflare Wrangler can run the Pages Functions locally. Install/use Wrangler, provide local `.dev.vars` values for the Turnstile keys, and run:

```sh
npx wrangler pages dev . --ai=AI
```

Workers AI runs remotely even during local development and uses the account's quota. Keep `.dev.vars` private and untracked.

## References

- [Cloudflare Workers AI free allocation and pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/)
- [Llama 3.2 Vision model card and zero-data-retention listing](https://developers.cloudflare.com/workers-ai/models/llama-3.2-11b-vision-instruct/)
- [Cloudflare Pages Functions and Workers AI bindings](https://developers.cloudflare.com/pages/functions/bindings/)
- [Cloudflare Turnstile setup](https://developers.cloudflare.com/turnstile/get-started/)
- [Llama 3.2 license](https://github.com/meta-llama/llama-models/blob/main/models/llama3_2/LICENSE)
- [Llama 3.2 acceptable use policy](https://github.com/meta-llama/llama-models/blob/main/models/llama3_2/USE_POLICY.md)
