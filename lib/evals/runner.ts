import { runAgent } from "@/lib/ai/agent";
import { createTestStore, type getStore } from "@/lib/db/store";
import type { EvalCase, EvalCaseResult } from "@/lib/types";

type StoreInstance = ReturnType<typeof getStore>;

/**
 * Runs eval cases against an isolated in-memory clone of the active settings,
 * knowledge base, procedures, and actions so running evals NEVER pollutes
 * your real Inbox conversations or Leads CRM.
 */
export async function runEvalSuite(
  sourceStore: StoreInstance,
  cases: EvalCase[]
): Promise<{
  passed: number;
  failed: number;
  passRate: number;
  results: EvalCaseResult[];
}> {
  const settings = sourceStore.getSettings();
  const docs = sourceStore.listKnowledgeDocs({ onlyEnabled: true });
  const procedures = sourceStore.listProcedures();
  const actions = sourceStore.listCustomActions();

  // Build isolated sandbox store mirroring production config
  const sandbox = createTestStore();
  sandbox.saveSettings(settings);
  // Clear auto-seeded defaults in sandbox and mirror real store exactly
  for (const d of sandbox.listKnowledgeDocs()) sandbox.deleteKnowledgeDoc(d.id);
  for (const d of docs) {
    sandbox.upsertKnowledgeDoc({
      id: d.id,
      title: d.title,
      category: d.category,
      sourceType: d.sourceType,
      sourceUrl: d.sourceUrl,
      content: d.content,
      featured: d.featured,
      enabled: d.enabled,
    });
  }
  for (const p of sandbox.listProcedures()) sandbox.deleteProcedure(p.id);
  for (const p of procedures) {
    sandbox.createProcedure({
      name: p.name,
      trigger: p.trigger,
      instructions: p.instructions,
      enabled: p.enabled,
    });
  }
  for (const a of actions) {
    sandbox.upsertCustomAction(a);
  }

  const results: EvalCaseResult[] = [];

  for (const c of cases) {
    const conv = sandbox.getOrCreateConversation({
      visitorId: `eval_${c.id}`,
      pageUrl: "https://eval-sandbox.local",
    });
    const res = await runAgent({
      store: sandbox,
      conversationId: conv.id,
      userMessage: c.question,
      pageUrl: "https://eval-sandbox.local",
    });

    const lowerReply = res.reply.toLowerCase();
    const matchedKeywords: string[] = [];
    const missingKeywords: string[] = [];
    for (const kw of c.expectedKeywords) {
      if (lowerReply.includes(kw.toLowerCase())) matchedKeywords.push(kw);
      else missingKeywords.push(kw);
    }

    const toolsCalled = res.toolCalls.map((t) => t.name);
    const toolMatched = c.expectedTool ? toolsCalled.includes(c.expectedTool) : true;
    const passed = missingKeywords.length === 0 && toolMatched;

    results.push({
      caseId: c.id,
      name: c.name,
      question: c.question,
      passed,
      reply: res.reply,
      matchedKeywords,
      missingKeywords,
      toolsCalled,
      expectedTool: c.expectedTool,
      toolMatched,
      citationsCount: res.citations.length,
      latencyMs: res.xray.latencyMs,
    });
  }

  const passed = results.filter((r) => r.passed).length;
  const failed = results.length - passed;
  const passRate = results.length > 0 ? Math.round((passed / results.length) * 100) : 100;

  return { passed, failed, passRate, results };
}
