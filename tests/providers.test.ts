import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { createTestStore } from "../lib/db/store";
import { runAgent } from "../lib/ai/agent";

function startMockServer(
  handler: (
    req: { url: string; headers: http.IncomingHttpHeaders; body: Record<string, unknown> }
  ) => Record<string, unknown>
): Promise<{ baseUrl: string; close: () => Promise<void> }> {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let raw = "";
      req.on("data", (chunk) => (raw += chunk));
      req.on("end", () => {
        const parsed = raw ? JSON.parse(raw) : {};
        const out = handler({
          url: req.url || "",
          headers: req.headers,
          body: parsed,
        });
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify(out));
      });
    });
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address() as { port: number };
      resolve({
        baseUrl: `http://127.0.0.1:${addr.port}`,
        close: () => new Promise((r) => server.close(() => r())),
      });
    });
  });
}

test("OpenAI provider executes tool calling loop and returns grounded reply", async () => {
  let calls = 0;
  let capturedAuth = "";
  const mock = await startMockServer(({ url, headers, body }) => {
    assert.equal(url, "/chat/completions");
    capturedAuth = String(headers.authorization || "");
    calls++;
    if (calls === 1) {
      assert.ok(Array.isArray(body.tools) && body.tools.length >= 2);
      return {
        choices: [
          {
            message: {
              content: null,
              tool_calls: [
                {
                  id: "call_openai_1",
                  type: "function",
                  function: {
                    name: "capture_lead",
                    arguments: JSON.stringify({
                      email: "sarah@usecarly.com",
                      name: "Sarah",
                      intent: "demo",
                    }),
                  },
                },
              ],
            },
          },
        ],
      };
    }
    return {
      choices: [
        {
          message: {
            content: "Thanks Sarah! I saved your details and we will follow up shortly.",
          },
        },
      ],
    };
  });

  try {
    const store = createTestStore();
    store.saveSettings({
      ai: {
        ...store.getSettings().ai,
        provider: "openai",
        model: "gpt-4o-mini",
        apiKey: "sk-openai-test",
        baseUrl: mock.baseUrl,
      },
    });
    const conv = store.getOrCreateConversation({ visitorId: "vis_openai" });
    const res = await runAgent({
      store,
      conversationId: conv.id,
      userMessage: "Hi, I'm Sarah (sarah@usecarly.com), I want a demo!",
    });

    assert.equal(capturedAuth, "Bearer sk-openai-test");
    assert.equal(calls, 2);
    assert.equal(res.xray.mode, "live");
    assert.equal(res.xray.provider, "openai");
    assert.equal(res.toolCalls.length, 1);
    assert.equal(res.toolCalls[0].name, "capture_lead");
    assert.match(res.reply, /Thanks Sarah/);
    assert.equal(store.listLeads()[0].email, "sarah@usecarly.com");
  } finally {
    await mock.close();
  }
});

test("Anthropic (Claude) provider executes native tool_use / tool_result loop", async () => {
  let calls = 0;
  let capturedKey = "";
  let capturedVersion = "";
  const mock = await startMockServer(({ url, headers, body }) => {
    assert.equal(url, "/messages");
    capturedKey = String(headers["x-api-key"] || "");
    capturedVersion = String(headers["anthropic-version"] || "");
    calls++;
    if (calls === 1) {
      assert.ok(Array.isArray(body.tools) && body.tools.length >= 2);
      return {
        content: [
          {
            type: "tool_use",
            id: "toolu_claude_1",
            name: "escalate_to_human",
            input: {
              reason: "Visitor requested human support",
              summary: "Needs help with custom enterprise SSO setup.",
              visitorEmail: "cto@acme.io",
            },
          },
        ],
      };
    }
    // Verify tool_result was sent back cleanly
    const msgs = body.messages as Array<{ role: string; content: unknown }>;
    assert.equal(msgs[msgs.length - 1].role, "user");
    return {
      content: [
        {
          type: "text",
          text: "I've escalated your SSO question to our engineering team right away.",
        },
      ],
    };
  });

  try {
    const store = createTestStore();
    store.saveSettings({
      ai: {
        ...store.getSettings().ai,
        provider: "anthropic",
        model: "claude-haiku-4-5",
        apiKey: "sk-ant-test",
        baseUrl: mock.baseUrl,
      },
    });
    const conv = store.getOrCreateConversation({ visitorId: "vis_claude" });
    const res = await runAgent({
      store,
      conversationId: conv.id,
      userMessage: "Can a human help me set up enterprise SSO? Email is cto@acme.io",
    });

    assert.equal(capturedKey, "sk-ant-test");
    assert.equal(capturedVersion, "2023-06-01");
    assert.equal(calls, 2);
    assert.equal(res.xray.mode, "live");
    assert.equal(res.xray.provider, "anthropic");
    assert.equal(res.toolCalls[0].name, "escalate_to_human");
    assert.equal(store.getConversation(conv.id)?.status, "escalated");
    assert.match(res.reply, /escalated your SSO/);
  } finally {
    await mock.close();
  }
});

test("OpenRouter provider sends attribution headers and runs full completion + tools", async () => {
  let capturedReferer = "";
  let capturedTitle = "";
  let capturedModel = "";
  const mock = await startMockServer(({ url, headers, body }) => {
    assert.equal(url, "/chat/completions");
    capturedReferer = String(headers["http-referer"] || "");
    capturedTitle = String(headers["x-title"] || "");
    capturedModel = String(body.model || "");
    return {
      choices: [
        {
          message: {
            content: "ChatWidget supports OpenAI, Anthropic, and OpenRouter out of the box!",
          },
        },
      ],
    };
  });

  try {
    const store = createTestStore();
    store.saveSettings({
      ai: {
        ...store.getSettings().ai,
        provider: "openrouter",
        model: "anthropic/claude-sonnet-4-5",
        apiKey: "sk-or-v1-test",
        baseUrl: mock.baseUrl,
      },
    });
    const conv = store.getOrCreateConversation({ visitorId: "vis_or" });
    const res = await runAgent({
      store,
      conversationId: conv.id,
      userMessage: "Which providers do you support?",
    });

    assert.equal(capturedReferer, "https://github.com/UseCarly/chatwidget");
    assert.equal(capturedTitle, "ChatWidget");
    assert.equal(capturedModel, "anthropic/claude-sonnet-4-5");
    assert.equal(res.xray.mode, "live");
    assert.equal(res.xray.provider, "openrouter");
    assert.match(res.reply, /OpenRouter/);
  } finally {
    await mock.close();
  }
});
