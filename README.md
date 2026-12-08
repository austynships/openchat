# Local AI Chat (Next.js)

Chat with free AI models that run on your own computer through [Ollama](https://ollama.com).

## Run it

Double-click **Start AI Chat.bat**. It starts Ollama, builds the app the first time, and opens http://localhost:3000.

Or from a terminal:

```
npm install
npm run dev      # development, with hot reload
npm run build && npm start   # production
```

Set `OLLAMA_URL` if Ollama runs somewhere other than `http://127.0.0.1:11434`.

## How it's put together

- `src/app/api/ollama/[...path]/route.ts`: streams requests to Ollama (`tags`, `chat`, `pull`, `delete`, `version` only)
- `src/components/ChatApp.tsx`: the main chat screen (state, streaming, voice)
- `src/components/*`: sidebar, messages, settings and models dialogs
- `src/lib/ollama.ts`: typed client for the proxy; `src/lib/markdown.ts`: safe mini Markdown renderer
- Chats and settings are saved in the browser's localStorage.
