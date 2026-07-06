# Hania's Dog House

A cozy 3D virtual pet game for Hania.

## Play

Open `index.html` or visit:

`https://podskarbi.github.io/Games/hania-dog/`

## AI stories

The game is static so it can live on GitHub Pages. For safety, it does **not** put a Claude API key in the browser.

Use the gear button in the game to set an optional AI story endpoint. That endpoint should be your own small proxy to Anthropic Claude. If no endpoint is set, the game uses built-in offline story moments.

The game sends:

```json
{
  "petName": "Luna",
  "action": "play",
  "stats": { "happy": 100, "food": 76, "energy": 80, "clean": 92 },
  "items": ["bed", "bowl"],
  "locale": "en"
}
```

The endpoint may return JSON:

```json
{
  "tag": "Luna's idea",
  "line": "Luna nudges the tennis ball under the new bed and waits with a proud tail wag."
}
```

Use Claude Haiku through your proxy with the current Claude API alias `claude-haiku-4-5`, or pin to `claude-haiku-4-5-20251001` if you want a fixed snapshot.
