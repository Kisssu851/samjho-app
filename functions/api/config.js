function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Cache-Control": "no-store",
      "Content-Type": "application/json; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function onRequestGet({ env }) {
  const hasTurnstile = Boolean(env.TURNSTILE_SITE_KEY && env.TURNSTILE_SECRET_KEY);
  const hasAI = Boolean(env.AI && typeof env.AI.run === "function");

  return json({
    aiReady: hasAI && hasTurnstile,
    turnstileSiteKey: hasTurnstile ? env.TURNSTILE_SITE_KEY : "",
  });
}
