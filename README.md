# OpenAI ChatGPT Wrapper (GitHub Pages)

A lightweight browser-only wrapper for ChatGPT that:

- Accepts an OpenAI API key from the UI.
- Creates a chat agent.
- Supports model-initiated API calls via a tool (`call_http_api`).
- Supports standard HTTP methods: GET, POST, PUT, PATCH, DELETE, HEAD, OPTIONS.
- Works as a static site (suitable for GitHub Pages).

## Run locally

Because this is a static app, you can open `index.html` directly or serve it:

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

## Deploy to GitHub Pages

1. Push this repository to GitHub.
2. In repository settings, enable GitHub Pages for the main branch (root).
3. Open the published URL.

## Notes

- API keys are kept in memory only in this demo.
- Browser CORS rules apply to external API calls from `call_http_api`.
- For production, use a backend proxy to protect secrets and enforce policy.
