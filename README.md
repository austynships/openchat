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

## Using the hosted version (e.g. Vercel)

The browser talks to Ollama directly at `http://localhost:11434`. A hosting server can't reach Ollama on your
computer, but your browser can. Each person who uses the site needs Ollama on their own computer, and Ollama must
be told to accept requests from the site once:

```
setx OLLAMA_ORIGINS "https://your-site.vercel.app"
```

Then quit Ollama from the tray icon and open it again. The app shows these steps, with your site's address
filled in, whenever it can't connect. You can change the Ollama address in Settings.

## How it's put together

- `src/components/ChatApp.tsx`: the main chat screen (state, streaming, voice)
- `src/components/*`: sidebar, messages, settings and models dialogs
- `src/components/ConnectHelp.tsx`: setup steps shown when Ollama can't be reached
- `src/lib/ollama.ts`: typed browser client for the Ollama API; `src/lib/markdown.ts`: safe mini Markdown renderer
- Chats and settings are saved in the browser's localStorage.
