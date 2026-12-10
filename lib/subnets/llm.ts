import type { FetchLike } from "../types";

export interface ChatMessage { role: "system" | "user" | "assistant"; content: string }

/** OpenAI-compatible LLM endpoints on Bittensor subnets. */
export interface LlmProvider {
  id: "kitani" | "chutes";
  netuid: number;
  name: string;
  url: string;
  model: string;
  apiKey: string;
  free: boolean;
  extraBody?: Record<string, unknown>;
}

/** Bittensor SN132 — Kitani. Free tier: 200 requests/day, no card (https://kitani.ai/docs/free-tier). */
export const KITANI_URL = "https://api.kitani.ai/v1/chat/completions";
export const DEFAULT_KITANI_MODEL = "qwen/qwen4-35b-a3b";
/** Bittensor SN64 — Chutes. Pay-as-you-go, no free tier (https://chutes.ai/pricing). */
export const CHUTES_URL = "https://llm.chutes.ai/v1/chat/completions";
export const DEFAULT_CHUTES_MODEL = "google/gemma-4-26B-A4B-it-TEE";

export async function chatCompletion(p: LlmProvider, messages: ChatMessage[], f: FetchLike = fetch, timeoutMs = 50000): Promise<string> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await f(p.url, {
      method: "POST",
      signal: ctrl.signal,
      headers: { Authorization: "Bearer " + p.apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: p.model,
        messages,
        temperature: 0.3,
        max_tokens: 1400,
        stream: false,
        ...(p.extraBody ?? {}),
      }),
    });
    if (!res.ok) {
      const body = (await res.text()).slice(0, 200);
      let msg = p.name + " HTTP " + res.status;
      try {
        const j = JSON.parse(body);
        const m = j?.error?.message ?? j?.detail;
        if (typeof m === "string") msg += ": " + m.slice(0, 120);
      } catch { /* non-JSON error body */ }
      throw new Error(msg);
    }
    const j = await res.json();
    const content = j?.choices?.[0]?.message?.content;
    if (typeof content !== "string" || !content.trim()) throw new Error(p.name + " returned an empty answer");
    return content;
  } finally {
    clearTimeout(timer);
  }
}
