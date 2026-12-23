import { PROVIDER_CATALOG } from "@/lib/ai/providers";
import { getStore } from "@/lib/db/store";
import { checkAdminAuth, corsOptions, jsonError, jsonOk } from "@/lib/http";
import type { WidgetSettings } from "@/lib/types";

export function OPTIONS() {
  return corsOptions();
}

function maskKey(key: string): string {
  if (!key) return "";
  if (key.length <= 8) return "••••••••";
  return `${key.slice(0, 4)}••••${key.slice(-4)}`;
}

export function GET(req: Request) {
  const denied = checkAdminAuth(req);
  if (denied) return denied;

  const settings = getStore().getSettings();
  return jsonOk({
    settings: {
      ...settings,
      ai: {
        ...settings.ai,
        apiKey: "",
        hasApiKey: Boolean(settings.ai.apiKey),
        maskedApiKey: maskKey(settings.ai.apiKey),
      },
      escalation: {
        ...settings.escalation,
        carlyEmailApiKey: "",
        hasCarlyEmailApiKey: Boolean(settings.escalation.carlyEmailApiKey),
      },
    },
    providers: PROVIDER_CATALOG,
  });
}

export async function PATCH(req: Request) {
  const denied = checkAdminAuth(req);
  if (denied) return denied;

  try {
    const body = (await req.json()) as Partial<WidgetSettings> & {
      clearApiKey?: boolean;
    };
    const store = getStore();
    const current = store.getSettings();

    const nextAi = body.ai ? { ...body.ai } : undefined;
    if (nextAi) {
      if (body.clearApiKey) {
        nextAi.apiKey = "";
      } else if (!nextAi.apiKey) {
        // Keep existing stored key if field left blank
        nextAi.apiKey = current.ai.apiKey;
      }
    }

    const nextEscalation = body.escalation ? { ...body.escalation } : undefined;
    if (nextEscalation && !nextEscalation.carlyEmailApiKey) {
      nextEscalation.carlyEmailApiKey = current.escalation.carlyEmailApiKey;
    }

    const updated = store.saveSettings({
      appearance: body.appearance,
      ai: nextAi,
      escalation: nextEscalation,
    });

    return jsonOk({
      settings: {
        ...updated,
        ai: {
          ...updated.ai,
          apiKey: "",
          hasApiKey: Boolean(updated.ai.apiKey),
          maskedApiKey: maskKey(updated.ai.apiKey),
        },
        escalation: {
          ...updated.escalation,
          carlyEmailApiKey: "",
          hasCarlyEmailApiKey: Boolean(updated.escalation.carlyEmailApiKey),
        },
      },
    });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Failed to save settings");
  }
}
