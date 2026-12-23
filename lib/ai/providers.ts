import type { AIProviderId } from "@/lib/types";

export interface ProviderMeta {
  id: AIProviderId;
  label: string;
  description: string;
  defaultModel: string;
  models: string[];
  requiresKey: boolean;
  defaultBaseUrl?: string;
}

export const PROVIDER_CATALOG: ProviderMeta[] = [
  {
    id: "demo",
    label: "Local Demo Mode (No Key)",
    description:
      "Instant hybrid BM25 retrieval, citations, lead capture & handoff with zero API keys.",
    defaultModel: "demo-hybrid-rag",
    models: ["demo-hybrid-rag"],
    requiresKey: false,
  },
  {
    id: "openai",
    label: "OpenAI",
    description: "GPT-4o mini, GPT-4o, GPT-4.1 with native tool calling.",
    defaultModel: "gpt-4o-mini",
    models: ["gpt-4o-mini", "gpt-4o", "gpt-4.1-mini", "gpt-4.1"],
    requiresKey: true,
    defaultBaseUrl: "https://api.openai.com/v1",
  },
  {
    id: "anthropic",
    label: "Anthropic (Claude)",
    description: "Claude Sonnet & Haiku with native tool use.",
    defaultModel: "claude-haiku-4-5",
    models: ["claude-haiku-4-5", "claude-sonnet-4-5", "claude-3-5-sonnet-latest"],
    requiresKey: true,
    defaultBaseUrl: "https://api.anthropic.com/v1",
  },
  {
    id: "gemini",
    label: "Google Gemini",
    description: "Gemini 2.5 Flash & Pro with function calling.",
    defaultModel: "gemini-2.5-flash",
    models: ["gemini-2.5-flash", "gemini-2.5-pro", "gemini-2.0-flash"],
    requiresKey: true,
    defaultBaseUrl: "https://generativelanguage.googleapis.com/v1beta",
  },
  {
    id: "openrouter",
    label: "OpenRouter",
    description: "One key for Claude, GPT, Gemini, Llama, DeepSeek & more.",
    defaultModel: "openai/gpt-4o-mini",
    models: [
      "openai/gpt-4o-mini",
      "anthropic/claude-sonnet-4-5",
      "google/gemini-2.5-flash",
      "deepseek/deepseek-chat",
    ],
    requiresKey: true,
    defaultBaseUrl: "https://openrouter.ai/api/v1",
  },
  {
    id: "ollama",
    label: "Ollama (Local)",
    description: "100% private local models via Ollama OpenAI-compatible API.",
    defaultModel: "llama3.2",
    models: ["llama3.2", "qwen2.5", "mistral"],
    requiresKey: false,
    defaultBaseUrl: "http://localhost:11434/v1",
  },
  {
    id: "custom",
    label: "Custom OpenAI-Compatible",
    description: "Groq, Together, Fireworks, DeepSeek, LiteLLM, or vLLM.",
    defaultModel: "llama-3.3-70b-versatile",
    models: ["llama-3.3-70b-versatile"],
    requiresKey: true,
    defaultBaseUrl: "https://api.groq.com/openai/v1",
  },
];

export interface ToolDefinition {
  name: string;
  description: string;
  parameters: {
    type: "object";
    properties: Record<
      string,
      { type: "string" | "number" | "boolean"; description: string }
    >;
    required: string[];
  };
}

export interface LLMMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  toolCallId?: string;
  toolName?: string;
  toolCalls?: Array<{ id: string; name: string; args: Record<string, unknown> }>;
}

export interface LLMCompletionResult {
  content: string;
  toolCalls: Array<{ id: string; name: string; args: Record<string, unknown> }>;
}

export interface LLMCallOptions {
  provider: AIProviderId;
  model: string;
  apiKey: string;
  baseUrl?: string;
  temperature: number;
  maxTokens: number;
  messages: LLMMessage[];
  tools: ToolDefinition[];
}

function safeJsonParse(raw: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

async function callOpenAICompatible(opts: LLMCallOptions): Promise<LLMCompletionResult> {
  const meta = PROVIDER_CATALOG.find((p) => p.id === opts.provider);
  const baseUrl = (opts.baseUrl || meta?.defaultBaseUrl || "https://api.openai.com/v1").replace(
    /\/+$/,
    ""
  );
  const endpoint = `${baseUrl}/chat/completions`;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (opts.apiKey) {
    headers.Authorization = `Bearer ${opts.apiKey}`;
  }
  if (opts.provider === "openrouter") {
    headers["HTTP-Referer"] = "https://github.com/UseCarly/chatwidget";
    headers["X-Title"] = "ChatWidget";
  }

  const formattedMessages = opts.messages.map((m) => {
    if (m.role === "tool") {
      return {
        role: "tool",
        tool_call_id: m.toolCallId || "call_0",
        content: m.content,
      };
    }
    if (m.role === "assistant" && m.toolCalls && m.toolCalls.length > 0) {
      return {
        role: "assistant",
        content: m.content || null,
        tool_calls: m.toolCalls.map((tc) => ({
          id: tc.id,
          type: "function",
          function: {
            name: tc.name,
            arguments: JSON.stringify(tc.args),
          },
        })),
      };
    }
    return { role: m.role, content: m.content };
  });

  const body: Record<string, unknown> = {
    model: opts.model || meta?.defaultModel || "gpt-4o-mini",
    messages: formattedMessages,
    temperature: opts.temperature,
    max_tokens: opts.maxTokens,
  };

  if (opts.tools.length > 0) {
    body.tools = opts.tools.map((t) => ({
      type: "function",
      function: {
        name: t.name,
        description: t.description,
        parameters: t.parameters,
      },
    }));
    body.tool_choice = "auto";
  }

  const res = await fetch(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`${opts.provider} error (${res.status}): ${errText.slice(0, 260)}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{
      message?: {
        content?: string | null;
        tool_calls?: Array<{
          id?: string;
          function?: { name?: string; arguments?: string };
        }>;
      };
    }>;
  };

  const msg = data.choices?.[0]?.message;
  const toolCalls = (msg?.tool_calls ?? []).map((tc, i) => ({
    id: tc.id || `call_${i}`,
    name: tc.function?.name || "",
    args: safeJsonParse(tc.function?.arguments || "{}"),
  }));

  return {
    content: msg?.content ?? "",
    toolCalls: toolCalls.filter((t) => t.name),
  };
}

async function callAnthropic(opts: LLMCallOptions): Promise<LLMCompletionResult> {
  const baseUrl = (opts.baseUrl || "https://api.anthropic.com/v1").replace(/\/+$/, "");
  const systemMsg = opts.messages
    .filter((m) => m.role === "system")
    .map((m) => m.content)
    .join("\n\n");

  const nonSystem: Array<Record<string, unknown>> = [];
  const pushAnthropicMsg = (role: "user" | "assistant", content: unknown) => {
    const prev = nonSystem[nonSystem.length - 1];
    if (prev && prev.role === role) {
      const prevBlocks = Array.isArray(prev.content)
        ? prev.content
        : [{ type: "text", text: String(prev.content) }];
      const nextBlocks = Array.isArray(content)
        ? content
        : [{ type: "text", text: String(content) }];
      prev.content = [...prevBlocks, ...nextBlocks];
      return;
    }
    nonSystem.push({ role, content });
  };

  for (const m of opts.messages) {
    if (m.role === "system") continue;
    if (m.role === "assistant" && m.toolCalls && m.toolCalls.length > 0) {
      const blocks: Array<Record<string, unknown>> = [];
      if (m.content) blocks.push({ type: "text", text: m.content });
      for (const tc of m.toolCalls) {
        blocks.push({ type: "tool_use", id: tc.id, name: tc.name, input: tc.args });
      }
      pushAnthropicMsg("assistant", blocks);
    } else if (m.role === "tool") {
      pushAnthropicMsg("user", [
        {
          type: "tool_result",
          tool_use_id: m.toolCallId || "call_0",
          content: m.content,
        },
      ]);
    } else {
      pushAnthropicMsg(m.role === "assistant" ? "assistant" : "user", m.content);
    }
  }

  // Anthropic requires the conversation to begin with a user turn
  while (nonSystem.length > 0 && nonSystem[0].role !== "user") {
    nonSystem.shift();
  }

  const body: Record<string, unknown> = {
    model: opts.model || "claude-haiku-4-5",
    max_tokens: opts.maxTokens,
    temperature: opts.temperature,
    system: systemMsg,
    messages: nonSystem,
  };

  if (opts.tools.length > 0) {
    body.tools = opts.tools.map((t) => ({
      name: t.name,
      description: t.description,
      input_schema: t.parameters,
    }));
  }

  const res = await fetch(`${baseUrl}/messages`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": opts.apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Anthropic error (${res.status}): ${errText.slice(0, 260)}`);
  }

  const data = (await res.json()) as {
    content?: Array<
      | { type: "text"; text: string }
      | { type: "tool_use"; id: string; name: string; input: Record<string, unknown> }
    >;
  };

  let text = "";
  const toolCalls: LLMCompletionResult["toolCalls"] = [];
  for (const block of data.content ?? []) {
    if (block.type === "text") text += block.text;
    if (block.type === "tool_use") {
      toolCalls.push({ id: block.id, name: block.name, args: block.input ?? {} });
    }
  }

  return { content: text, toolCalls };
}

async function callGemini(opts: LLMCallOptions): Promise<LLMCompletionResult> {
  const baseUrl = (
    opts.baseUrl || "https://generativelanguage.googleapis.com/v1beta"
  ).replace(/\/+$/, "");
  const model = opts.model || "gemini-2.5-flash";
  const systemText = opts.messages
    .filter((m) => m.role === "system")
    .map((m) => m.content)
    .join("\n\n");

  const contents: Array<Record<string, unknown>> = [];
  for (const m of opts.messages) {
    if (m.role === "system") continue;
    if (m.role === "assistant") {
      const parts: Array<Record<string, unknown>> = [];
      if (m.content) parts.push({ text: m.content });
      for (const tc of m.toolCalls ?? []) {
        parts.push({ functionCall: { name: tc.name, args: tc.args } });
      }
      contents.push({ role: "model", parts });
    } else if (m.role === "tool") {
      contents.push({
        role: "user",
        parts: [
          {
            functionResponse: {
              name: m.toolName || "tool",
              response: safeJsonParse(m.content),
            },
          },
        ],
      });
    } else {
      contents.push({ role: "user", parts: [{ text: m.content }] });
    }
  }

  const body: Record<string, unknown> = {
    systemInstruction: { parts: [{ text: systemText }] },
    contents,
    generationConfig: {
      temperature: opts.temperature,
      maxOutputTokens: opts.maxTokens,
    },
  };

  if (opts.tools.length > 0) {
    body.tools = [
      {
        functionDeclarations: opts.tools.map((t) => ({
          name: t.name,
          description: t.description,
          parameters: t.parameters,
        })),
      },
    ];
  }

  const endpoint = `${baseUrl}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(opts.apiKey)}`;
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Gemini error (${res.status}): ${errText.slice(0, 260)}`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{
      content?: {
        parts?: Array<{
          text?: string;
          functionCall?: { name: string; args?: Record<string, unknown> };
        }>;
      };
    }>;
  };

  let text = "";
  const toolCalls: LLMCompletionResult["toolCalls"] = [];
  const parts = data.candidates?.[0]?.content?.parts ?? [];
  parts.forEach((part, idx) => {
    if (part.text) text += part.text;
    if (part.functionCall?.name) {
      toolCalls.push({
        id: `gemini_${idx}`,
        name: part.functionCall.name,
        args: part.functionCall.args ?? {},
      });
    }
  });

  return { content: text, toolCalls };
}

export async function callLLM(opts: LLMCallOptions): Promise<LLMCompletionResult> {
  if (opts.provider === "anthropic") return callAnthropic(opts);
  if (opts.provider === "gemini") return callGemini(opts);
  return callOpenAICompatible(opts);
}
