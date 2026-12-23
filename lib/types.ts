export type AIProviderId =
  | "demo"
  | "openai"
  | "anthropic"
  | "gemini"
  | "openrouter"
  | "ollama"
  | "custom";

export type WidgetThemeMode = "light" | "dark" | "auto";
export type WidgetPosition = "bottom-right" | "bottom-left";
export type LauncherStyle = "pill" | "circle";
export type WidgetHeaderStyle = "light" | "solid" | "gradient";
export type WidgetRadius = "sharp" | "soft" | "rounded";
export type EmailCollectionMode =
  | "off"
  | "before_chat"
  | "after_first_message"
  | "manual";

export interface WidgetThemeTokens {
  bgColor: string;
  surfaceColor: string;
  borderColor: string;
  textColor: string;
  mutedColor: string;
  userBubbleBg: string;
  userBubbleText: string;
  botBubbleBg: string;
  botBubbleText: string;
  launcherBg: string;
  launcherText: string;
  fontFamily: string;
  panelWidth: number;
  panelHeight: number;
  panelRadius: number;
  bubbleRadius: number;
  shadowStyle: "none" | "subtle" | "elevated";
}

export interface StarterPrompt {
  id: string;
  label: string;
  prompt: string;
}

export interface ProactiveRule {
  id: string;
  urlPattern: string;
  message: string;
  delaySeconds: number;
  enabled: boolean;
}

export interface WidgetAppearance {
  brandName: string;
  tagline: string;
  greetingTitle: string;
  greetingSubtitle: string;
  initialMessage: string;
  inputPlaceholder: string;
  statusText: string;
  accentColor: string;
  accentEndColor: string;
  headerStyle: WidgetHeaderStyle;
  borderRadius: WidgetRadius;
  themeMode: WidgetThemeMode;
  position: WidgetPosition;
  launcherStyle: LauncherStyle;
  launcherLabel: string;
  avatarText: string;
  avatarUrl: string;
  showHomeTab: boolean;
  showHelpTab: boolean;
  showCitations: boolean;
  showFeedback: boolean;
  showBranding: boolean;
  emailCollectionMode: EmailCollectionMode;
  emailCollectionTitle: string;
  collectName: boolean;
  collectCompany: boolean;
  allowSkipEmail: boolean;
  proactiveMessage: string;
  proactiveRules: ProactiveRule[];
  bookingUrl: string;
  bookingLabel: string;
  starterPrompts: StarterPrompt[];
  theme: WidgetThemeTokens;
  customCss: string;
}

export interface AIConfig {
  provider: AIProviderId;
  model: string;
  embeddingProvider?: "auto" | "local" | "openai" | "gemini" | "ollama";
  temperature: number;
  maxTokens: number;
  baseUrl: string;
  apiKey: string;
  systemGuidance: string;
  fallbackMessage: string;
  strictGrounding: boolean;
  enableLeadCapture: boolean;
  enableHumanHandoff: boolean;
  enableMeetingBooking: boolean;
}

export interface EscalationConfig {
  slackWebhookUrl: string;
  webhookUrl: string;
  escalationEmail: string;
  carlyEmailApiKey: string;
}

export interface WidgetSettings {
  appearance: WidgetAppearance;
  ai: AIConfig;
  escalation: EscalationConfig;
}

export type KnowledgeSourceType = "markdown" | "url" | "qa" | "file";

export interface KnowledgeDoc {
  id: string;
  title: string;
  category: string;
  sourceType: KnowledgeSourceType;
  sourceUrl: string;
  content: string;
  featured: boolean;
  enabled: boolean;
  chunkCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface KnowledgeChunk {
  id: string;
  docId: string;
  docTitle: string;
  docUrl: string;
  docCategory: string;
  chunkIndex: number;
  content: string;
  embedding: number[] | null;
}

export interface RetrievedChunk {
  chunkId: string;
  docId: string;
  docTitle: string;
  docUrl: string;
  docCategory: string;
  excerpt: string;
  content: string;
  score: number;
}

export interface Procedure {
  id: string;
  name: string;
  trigger: string;
  instructions: string;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ActionParam {
  name: string;
  type: "string" | "number" | "boolean";
  description: string;
  required: boolean;
}

export interface CustomAction {
  id: string;
  name: string;
  description: string;
  method: "GET" | "POST";
  url: string;
  headers: Record<string, string>;
  params: ActionParam[];
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ToolCallTrace {
  id: string;
  name: string;
  args: Record<string, unknown>;
  result: unknown;
  status: "success" | "error";
  durationMs: number;
  uiCard?: ActionUICard;
}

export interface ActionUICard {
  type: "lead_captured" | "escalated" | "booking" | "custom";
  title: string;
  subtitle: string;
  url?: string;
  ctaLabel?: string;
  meta?: Record<string, string>;
}

export interface Citation {
  docId: string;
  title: string;
  url: string;
  category: string;
  excerpt: string;
  score: number;
}

export type ConversationStatus = "open" | "resolved" | "escalated";

export interface Conversation {
  id: string;
  visitorId: string;
  visitorName: string;
  visitorEmail: string;
  visitorMeta: Record<string, string>;
  pageUrl: string;
  status: ConversationStatus;
  summary: string;
  lastMessagePreview: string;
  messageCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  role: "user" | "assistant" | "human";
  content: string;
  citations: Citation[];
  toolCalls: ToolCallTrace[];
  feedback: "up" | "down" | null;
  provider?: string;
  model?: string;
  latencyMs?: number;
  createdAt: string;
}

export interface Lead {
  id: string;
  conversationId: string | null;
  name: string;
  email: string;
  company: string;
  intent: string;
  notes: string;
  pageUrl: string;
  createdAt: string;
}

export interface XRayTrace {
  provider: AIProviderId;
  model: string;
  latencyMs: number;
  retrievalMode: "hybrid" | "bm25";
  retrievedChunks: RetrievedChunk[];
  matchedProcedures: Array<{ id: string; name: string; trigger: string }>;
  toolCalls: ToolCallTrace[];
  mode: "live" | "demo";
}

export interface EvalCase {
  id: string;
  name: string;
  question: string;
  expectedKeywords: string[];
  expectedTool: string;
  createdAt: string;
}

export interface EvalCaseResult {
  caseId: string;
  name: string;
  question: string;
  passed: boolean;
  reply: string;
  matchedKeywords: string[];
  missingKeywords: string[];
  toolsCalled: string[];
  expectedTool: string;
  toolMatched: boolean;
  citationsCount: number;
  latencyMs: number;
}

export interface DashboardMetrics {
  totalConversations: number;
  aiResolvedCount: number;
  escalatedCount: number;
  openCount: number;
  leadsCount: number;
  knowledgeDocsCount: number;
  chunksCount: number;
  positiveFeedback: number;
  negativeFeedback: number;
  resolutionRate: number;
}
