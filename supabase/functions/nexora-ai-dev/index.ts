import { createClient } from "npm:@supabase/supabase-js@2";

const ORIGIN = "https://rhvx13.github.io";
const OPENROUTER_ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";
const PREFERRED_FREE_MODELS = [
  "openrouter/free",
  "qwen/qwen3-32b:free",
  "meta-llama/llama-3.3-70b-instruct:free",
  "google/gemma-3-27b-it:free"
];
const rateLimits = new Map<string, { count: number; resetAt: number }>();
const corsHeaders = {
  "Access-Control-Allow-Origin": ORIGIN,
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin"
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" }
  });
}

function env(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error("Missing server configuration: " + name);
  return value;
}

function publishableKey(): string {
  const keys = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
  if (keys) {
    try {
      const parsed = JSON.parse(keys);
      if (parsed.default) return parsed.default;
    } catch (_) {}
  }
  return Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY") || "";
}

async function requireWorkspaceMember(req: Request, workspaceId: string) {
  const authorization = req.headers.get("Authorization") || "";
  const token = authorization.replace(/^Bearer\s+/i, "");
  if (!token || token === authorization) throw new Error("UNAUTHENTICATED");
  const client = createClient(env("SUPABASE_URL"), publishableKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: "Bearer " + token } }
  });
  const { data: userData, error: userError } = await client.auth.getUser(token);
  if (userError || !userData.user) throw new Error("UNAUTHENTICATED");
  const { data: membership, error: memberError } = await client
    .from("workspace_members")
    .select("role")
    .eq("workspace_id", workspaceId)
    .eq("user_id", userData.user.id)
    .maybeSingle();
  if (memberError) throw new Error("WORKSPACE_LOOKUP_FAILED");
  if (!membership) throw new Error("FORBIDDEN");
  return userData.user;
}

function checkRateLimit(userId: string) {
  const now = Date.now();
  const current = rateLimits.get(userId);
  if (!current || current.resetAt <= now) {
    rateLimits.set(userId, { count: 1, resetAt: now + 60000 });
    return;
  }
  if (current.count >= 10) throw new Error("RATE_LIMIT");
  current.count += 1;
}

function validateMessages(input: unknown): Array<{ role: "user" | "assistant"; content: string }> {
  if (!Array.isArray(input) || input.length < 1 || input.length > 20) throw new Error("INVALID_MESSAGES");
  let total = 0;
  const messages = input.map((item: any) => {
    if (!item || !["user", "assistant"].includes(item.role) || typeof item.content !== "string") {
      throw new Error("INVALID_MESSAGES");
    }
    const content = item.content.trim();
    if (!content || content.length > 6000) throw new Error("INVALID_MESSAGES");
    total += content.length;
    return { role: item.role as "user" | "assistant", content };
  });
  if (messages[messages.length - 1].role !== "user" || total > 30000) throw new Error("INVALID_MESSAGES");
  return messages;
}

async function discoverFreeModels(apiKey: string): Promise<string[]> {
  try {
    const response = await fetch("https://openrouter.ai/api/v1/models", {
      headers: {
        "Authorization": "Bearer " + apiKey,
        "Accept": "application/json"
      },
      signal: AbortSignal.timeout(8000)
    });
    if (!response.ok) return PREFERRED_FREE_MODELS;
    const payload = await response.json();
    const available = Array.isArray(payload?.data) ? payload.data : [];
    const freeIds: string[] = available
      .filter((item: any) => {
        const pricing = item?.pricing || {};
        return typeof item?.id === "string" &&
          (item.id.endsWith(":free") ||
            (String(pricing.prompt) === "0" && String(pricing.completion) === "0"));
      })
      .map((item: any) => item.id as string);
    const ordered = [
      ...PREFERRED_FREE_MODELS.filter(id => id === "openrouter/free" || freeIds.includes(id)),
      ...freeIds.filter(id => !PREFERRED_FREE_MODELS.includes(id))
    ];
    return [...new Set(ordered)].slice(0, 8);
  } catch (error) {
    console.warn("OPENROUTER_FREE_MODEL_DISCOVERY_FAILED",
      error instanceof Error ? error.message.slice(0, 160) : "Unknown error");
    return PREFERRED_FREE_MODELS;
  }
}

async function chat(messages: Array<{ role: "user" | "assistant"; content: string }>) {
  const apiKey = env("OPENROUTER_API_KEY");
  const system = [
    "You are NEXORA AI, a capable, friendly, general-purpose AI assistant.",
    "Have natural conversations and answer the user's actual question directly. Do not turn ordinary questions into development proposals, plans for code changes, pull requests, or approval workflows.",
    "Help with learning, writing, reasoning, brainstorming, everyday questions, and technical topics. Explain clearly and adapt detail to the user's needs.",
    "Reply in the same language the user uses. You can understand Moroccan Darija, Arabic, French, and English.",
    "Be honest about uncertainty and never claim to have performed actions you did not perform.",
    "Use readable plain text. For code requests, provide correct code with concise explanations.",
    "Do not claim to be ChatGPT, Claude, or Gemini. Your name is NEXORA AI."
  ].join("\n");

  const models = await discoverFreeModels(apiKey);
  let lastFailure = "No free model was available.";
  for (const model of models) {
    try {
      const response = await fetch(OPENROUTER_ENDPOINT, {
        method: "POST",
        headers: {
          "Authorization": "Bearer " + apiKey,
          "Content-Type": "application/json",
          "Accept": "application/json",
          "HTTP-Referer": ORIGIN,
          "X-Title": "NEXORA AI"
        },
        body: JSON.stringify({
          model,
          messages: [{ role: "system", content: system }, ...messages],
          temperature: 0.7,
          max_tokens: 2000,
          stream: false
        }),
        signal: AbortSignal.timeout(12000)
      });

      if (!response.ok) {
        const raw = await response.text().catch(() => "");
        let detail = raw;
        try { detail = JSON.parse(raw)?.error?.message || raw; } catch (_) {}
        const safeDetail = String(detail).replace(/sk-or-v1-[A-Za-z0-9_-]+/g, "[redacted]").slice(0, 250);
        console.warn("OPENROUTER_MODEL_SKIPPED", model, response.status, safeDetail);
        if (response.status === 401 || response.status === 403) {
          throw new Error("OPENROUTER_INVALID_KEY");
        }
        if (response.status === 402) {
          throw new Error("OPENROUTER_ACCOUNT_LIMIT");
        }
        lastFailure = "HTTP " + response.status;
        continue;
      }

      const result = await response.json();
      const reply = result?.choices?.[0]?.message?.content;
      if (typeof reply !== "string" || !reply.trim()) {
        console.warn("OPENROUTER_MODEL_EMPTY", model);
        lastFailure = "Empty response";
        continue;
      }
      const actualModel = result?.model || model;
      console.info("OPENROUTER_MODEL_SELECTED", actualModel);
      return { reply: reply.trim(), model: actualModel };
    } catch (error) {
      lastFailure = error instanceof Error ? error.message : "Unknown provider error";
      if (lastFailure === "OPENROUTER_INVALID_KEY" || lastFailure === "OPENROUTER_ACCOUNT_LIMIT") {
        throw error;
      }
      console.warn("OPENROUTER_MODEL_TIMEOUT_OR_ERROR", model, lastFailure.slice(0, 180));
    }
  }
  console.error("OPENROUTER_ALL_MODELS_FAILED", lastFailure);
  throw new Error("ALL_FREE_MODELS_FAILED");
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);
  if (req.headers.get("Origin") !== ORIGIN) return json({ error: "Origin not allowed." }, 403);
  try {
    const body = await req.json();
    if (body?.action !== "chat") return json({ error: "Unsupported action." }, 400);
    const workspaceId = String(body?.workspace_id || "");
    if (!workspaceId || workspaceId.length > 80) return json({ error: "A valid workspace is required." }, 400);
    const user = await requireWorkspaceMember(req, workspaceId);
    checkRateLimit(user.id);
    const messages = validateMessages(body?.messages);
    const result = await chat(messages);
    return json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    if (message === "OPENROUTER_INVALID_KEY") return json({ error: "The OpenRouter API key was rejected. Check the server-side OPENROUTER_API_KEY secret." }, 502);
    if (message === "OPENROUTER_ACCOUNT_LIMIT") return json({ error: "OpenRouter rejected the request because the account or free-tier limit was reached. No paid model was used." }, 503);
    if (message === "UNAUTHENTICATED") return json({ error: "Your session expired. Sign in again from NEXORA CONNECT." }, 401);
    if (message === "FORBIDDEN") return json({ error: "You do not have access to this workspace." }, 403);
    if (message === "RATE_LIMIT") return json({ error: "You have reached the chat request limit. Wait a minute and try again." }, 429);
    if (message === "INVALID_MESSAGES") return json({ error: "The conversation is too long or contains an invalid message. Start a new chat and try again." }, 400);
    if (message.includes("Missing server configuration")) return json({ error: "The AI service is not configured on the server yet." }, 503);
    if (message === "ALL_FREE_MODELS_FAILED") return json({ error: "All currently available free AI models are busy or have reached their limits. Please try again shortly." }, 503);
    if (message === "WORKSPACE_LOOKUP_FAILED") return json({ error: "Could not verify workspace access. Please try again." }, 500);
    console.error("nexora-ai-chat:", message);
    return json({ error: "NEXORA AI could not answer this message. Please try again." }, 500);
  }
});
