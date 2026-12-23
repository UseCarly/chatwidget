import { runAgent } from "@/lib/ai/agent";
import { getStore } from "@/lib/db/store";
import { CORS_HEADERS, corsOptions, jsonError, jsonOk } from "@/lib/http";

export function OPTIONS() {
  return corsOptions();
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      conversationId?: string;
      visitorId?: string;
      message?: string;
      visitorName?: string;
      visitorEmail?: string;
      visitorMeta?: Record<string, string>;
      pageUrl?: string;
      stream?: boolean;
    };

    const messageText = body.message?.trim() ?? "";
    if (!messageText) {
      return jsonError("message is required", 400);
    }

    const store = getStore();
    const visitorId = body.visitorId?.trim() || "anon_visitor";
    const conv = store.getOrCreateConversation({
      conversationId: body.conversationId,
      visitorId,
      visitorName: body.visitorName,
      visitorEmail: body.visitorEmail,
      visitorMeta: body.visitorMeta,
      pageUrl: body.pageUrl,
    });

    const userMsg = store.addMessage({
      conversationId: conv.id,
      role: "user",
      content: messageText,
    });

    const result = await runAgent({
      store,
      conversationId: conv.id,
      userMessage: messageText,
      pageUrl: body.pageUrl || conv.pageUrl,
    });

    const assistantMsg = store.addMessage({
      conversationId: conv.id,
      role: "assistant",
      content: result.reply,
      citations: result.citations,
      toolCalls: result.toolCalls,
      provider: result.xray.provider,
      model: result.xray.model,
      latencyMs: result.xray.latencyMs,
    });

    const updatedConv = store.getConversation(conv.id);

    if (!body.stream) {
      return jsonOk({
        conversation: updatedConv,
        userMessage: userMsg,
        message: assistantMsg,
        xray: result.xray,
      });
    }

    // Stream token-like chunks via SSE for smooth Fin-style typing UX
    const encoder = new TextEncoder();
    const words = result.reply.split(/(\s+)/);

    const stream = new ReadableStream({
      async start(controller) {
        const send = (event: string, data: unknown) => {
          controller.enqueue(
            encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
          );
        };

        send("meta", {
          conversationId: conv.id,
          userMessageId: userMsg.id,
          assistantMessageId: assistantMsg.id,
        });

        for (const tc of result.toolCalls) {
          send("tool", tc);
        }

        // Stream in crisp 2-word batches so responses feel fluid without artificial lag
        for (let i = 0; i < words.length; i += 3) {
          const piece = words.slice(i, i + 3).join("");
          send("delta", { text: piece });
          await new Promise((r) => setTimeout(r, 12));
        }

        send("done", {
          conversation: updatedConv,
          message: assistantMsg,
          xray: result.xray,
        });
        controller.close();
      },
    });

    return new Response(stream, {
      headers: {
        ...CORS_HEADERS,
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Failed to process chat message",
      500
    );
  }
}
