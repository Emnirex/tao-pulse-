import type { FetchLike } from "../types";

/** Bittensor SN64 — Chutes. OpenAI-compatible decentralized inference. Docs: https://chutes.ai/docs */
export const CHUTES_URL = "https://llm.chutes.ai/v1/chat/completions";
export const DEFAULT_CHUTES_MODEL = "google/gemma-4-26B-A4B-it-TEE";

export interface ChatMessage { role: "system" | "user" | "assistant"; content: string }

export async function chutesChat(opts: {
  apiKey: string;
  model?: string;
  messages: ChatMessage[];
  fetchImpl?: FetchLike;
  timeoutMs?: number;
}): Promise<string> {
  const f = opts.fetchImpl ?? fetch;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 45000);
  try {
    const res = await f(CHUTES_URL, {
      method: "POST",
      signal: ctrl.signal,
      headers: { Authorization: "Bearer " + opts.apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: opts.model || DEFAULT_CHUTES_MODEL,
        messages: opts.messages,
        temperature: 0.3,
        max_tokens: 1400,
        stream: false,
      }),
    });
    if (!res.ok) {
      const body = (await res.text()).slice(0, 200);
      throw new Error("Chutes HTTP " + res.status + (body ? ": " + body : ""));
    }
    const j = await res.json();
    const content = j?.choices?.[0]?.message?.content;
    if (typeof content !== "string" || !content.trim()) throw new Error("Chutes returned an empty answer");
    return content;
  } finally {
    clearTimeout(timer);
  }
}
