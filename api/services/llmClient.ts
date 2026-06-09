import { existsSync, readFileSync } from 'fs';
import os from 'os';
import path from 'path';

type OpenClawModel = { id?: string; name?: string };
type OpenClawProvider = {
  baseUrl?: string;
  apiKey?: string;
  models?: OpenClawModel[];
};
type OpenClawConfig = {
  models?: {
    providers?: Record<string, OpenClawProvider>;
  };
};

function normalizeChatEndpoint(value: string) {
  const trimmed = value.replace(/\/+$/, '');
  return /\/chat\/completions$/.test(trimmed) ? trimmed : `${trimmed}/chat/completions`;
}

function openClawGlmConfig() {
  const configPath = path.join(os.homedir(), '.openclaw', 'openclaw.json');
  if (!existsSync(configPath)) return undefined;
  try {
    const config = JSON.parse(readFileSync(configPath, 'utf-8')) as OpenClawConfig;
    const providers = config.models?.providers ?? {};
    const provider = Object.values(providers).find((item) => item.models?.some((model) => model.id === 'glm-4.7' || model.name === 'glm-4.7'));
    if (!provider?.baseUrl || !provider.apiKey) return undefined;
    return {
      endpoint: normalizeChatEndpoint(provider.baseUrl),
      apiKey: provider.apiKey,
      model: 'glm-4.7',
    };
  } catch {
    return undefined;
  }
}

export function extractJson<T>(text: string) {
  const match = /\{[\s\S]*\}/.exec(text);
  if (!match) return undefined;
  try {
    return JSON.parse(match[0]) as T;
  } catch {
    return undefined;
  }
}

export async function callJsonLargeModel<T>(prompt: string, system = '你是足球比赛预测分析师。只返回 JSON，不要返回 Markdown。') {
  const openClaw = openClawGlmConfig();
  const apiKey = process.env.CODING_PLAN_API_KEY || openClaw?.apiKey || process.env.OPENAI_API_KEY;
  if (!apiKey) return undefined;

  const endpoint = normalizeChatEndpoint(process.env.CODING_PLAN_BASE_URL || openClaw?.endpoint || 'https://api.openai.com/v1/chat/completions');
  const model = process.env.CODING_PLAN_MODEL || openClaw?.model || process.env.OPENAI_MODEL || 'gpt-4o-mini';
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.35,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: prompt },
        ],
      }),
    });
    if (!response.ok) return undefined;
    const data = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
    return extractJson<T>(data.choices?.[0]?.message?.content ?? '');
  } catch {
    return undefined;
  }
}
