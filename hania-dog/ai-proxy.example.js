// Cloudflare Worker style example. Keep ANTHROPIC_API_KEY as a secret in the
// worker environment. Do not paste API keys into the browser game.

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") return cors(null, 204);
    if (request.method !== "POST") return cors({ error: "POST only" }, 405);

    const payload = await request.json().catch(() => null);
    if (!payload) return cors({ error: "Invalid JSON" }, 400);

    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01"
      },
      body: JSON.stringify({
        model: env.CLAUDE_MODEL || "claude-haiku-4-5",
        max_tokens: 140,
        system: [
          "You write tiny wholesome virtual-pet moments for a child.",
          "Return compact JSON only: {\"tag\":\"...\",\"line\":\"...\"}.",
          "No danger, sadness, scolding, purchases, logins, or external links.",
          "Keep the line playful, specific to the dog, and under 28 words."
        ].join(" "),
        messages: [{
          role: "user",
          content: JSON.stringify({
            petName: String(payload.petName || "Luna").slice(0, 18),
            action: String(payload.action || "play").slice(0, 20),
            stats: payload.stats || {},
            items: Array.isArray(payload.items) ? payload.items.slice(0, 8) : [],
            locale: payload.locale === "pl" ? "pl" : "en"
          })
        }]
      })
    });

    if (!response.ok) {
      return cors({ error: "Claude request failed" }, 502);
    }

    const data = await response.json();
    const text = data.content?.find((part) => part.type === "text")?.text || "{}";
    let story;
    try {
      story = JSON.parse(text);
    } catch {
      story = { tag: "Luna's idea", line: text.slice(0, 180) };
    }
    return cors(story);
  }
};

function cors(body, status = 200) {
  return new Response(body == null ? null : JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "access-control-allow-origin": "*",
      "access-control-allow-methods": "POST, OPTIONS",
      "access-control-allow-headers": "content-type"
    }
  });
}
