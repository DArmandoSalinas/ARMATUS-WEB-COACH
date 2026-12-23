/**
 * Chat / vision model for coaching copy and boceto QA.
 * Override with OPENAI_MODEL (for example `gpt-6.1-terra`) without code changes.
 */
export const DEFAULT_OPENAI_MODEL = "gpt-6-luna";

/**
 * Image model for unmatched bocetos. gpt-image-1 and dall-e-3 are shut down.
 * Override with OPENAI_IMAGE_MODEL without code changes.
 */
export const DEFAULT_OPENAI_IMAGE_MODEL = "gpt-image-2.6-sunburst";

export function openaiChatModel(): string {
  const fromEnv = process.env.OPENAI_MODEL?.trim();
  return fromEnv || DEFAULT_OPENAI_MODEL;
}

export function openaiImageModel(): string {
  const fromEnv = process.env.OPENAI_IMAGE_MODEL?.trim();
  return fromEnv || DEFAULT_OPENAI_IMAGE_MODEL;
}

function isGpt6Family(model: string): boolean {
  return /^gpt-6/i.test(model);
}

/** GPT-6 Luna, GPT-6 Sol, and GPT-6.1 Terra accept `reasoning_effort: "none"`. */
function gpt6SupportsReasoningNone(model: string): boolean {
  const id = model.toLowerCase();
  return (
    id === "gpt-6-luna" ||
    id.startsWith("gpt-6-luna-") ||
    id === "gpt-6.1-terra" ||
    id.startsWith("gpt-6.1-terra-") ||
    id === "gpt-6-sol" ||
    id.startsWith("gpt-6-sol-")
  );
}

export type OpenAiChatCompat = {
  model: string;
  temperature?: number;
  max_completion_tokens?: number;
  reasoning_effort?: "none";
};

/**
 * Chat Completions fields that stay valid on GPT-6 Luna / Terra.
 * GPT-6 rejects `temperature` unless reasoning is off, and `max_tokens` is
 * replaced by `max_completion_tokens`.
 */
export function openaiChatCompat(opts?: {
  temperature?: number;
  maxCompletionTokens?: number;
}): OpenAiChatCompat {
  const model = openaiChatModel();
  const gpt6 = isGpt6Family(model);
  const reasoningOff = gpt6 && gpt6SupportsReasoningNone(model);
  const allowTemperature = !gpt6 || reasoningOff;

  return {
    model,
    ...(allowTemperature && opts?.temperature != null
      ? { temperature: opts.temperature }
      : {}),
    ...(opts?.maxCompletionTokens != null
      ? { max_completion_tokens: opts.maxCompletionTokens }
      : {}),
    ...(reasoningOff ? { reasoning_effort: "none" as const } : {}),
  };
}
