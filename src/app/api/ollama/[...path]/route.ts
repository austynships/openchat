import type { NextRequest } from "next/server";

// Proxies the browser to the local Ollama server so there are no CORS issues
// and responses stream straight through (tokens appear live).
const OLLAMA = process.env.OLLAMA_URL ?? "http://127.0.0.1:11434";
const ALLOWED = new Set(["tags", "chat", "pull", "delete", "version"]);

async function proxy(req: NextRequest, ctx: RouteContext<"/api/ollama/[...path]">) {
  const { path } = await ctx.params;
  const endpoint = path.join("/");
  if (!ALLOWED.has(endpoint)) {
    return Response.json({ error: "Unknown endpoint" }, { status: 404 });
  }

  const body = req.method === "GET" ? undefined : await req.text();
  let upstream: Response;
  try {
    upstream = await fetch(`${OLLAMA}/api/${endpoint}`, {
      method: req.method,
      headers: { "Content-Type": "application/json" },
      body,
      signal: req.signal, // pressing Stop in the UI cancels generation in Ollama too
    });
  } catch {
    return Response.json(
      { error: "Ollama is not running. Start it (open the Ollama app or run 'ollama serve')." },
      { status: 503 },
    );
  }

  return new Response(upstream.body, {
    status: upstream.status,
    headers: {
      "Content-Type": upstream.headers.get("Content-Type") ?? "application/x-ndjson",
      "Cache-Control": "no-cache",
    },
  });
}

export { proxy as GET, proxy as POST, proxy as DELETE };
