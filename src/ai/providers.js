import { t } from '../i18n.js'
import { listGeminiModels, geminiBase } from './gemini-models.js'

const compatible = (base, ...models) => ({
  url: base + '/chat/completions',
  catalog: base + '/models',
  models,
})

export const providers = {
  gemini: {
    catalog: geminiBase,
    models: ['gemini-flash-latest', 'gemini-2.5-flash', 'gemini-2.5-pro'],
  },
  deepseek: compatible(
    'https://api.deepseek.com',
    'deepseek-v4-flash',
    'deepseek-v4-pro',
  ),
  claude: {
    url: 'https://api.anthropic.com/v1/messages',
    catalog: 'https://api.anthropic.com/v1/models',
    models: ['claude-sonnet-4-6', 'claude-haiku-4-5', 'claude-opus-4-6'],
  },
  openai: compatible(
    'https://api.openai.com/v1',
    'gpt-5-mini',
    'gpt-5.4-mini',
    'gpt-4o-mini',
  ),
  qwen: compatible(
    'https://dashscope-intl.aliyuncs.com/compatible-mode/v1',
    'qwen-plus',
    'qwen-flash',
    'qwen-max',
  ),
  openrouter: compatible(
    'https://openrouter.ai/api/v1',
    'openrouter/auto',
    'openrouter/free',
  ),
  grok: compatible(
    'https://api.x.ai/v1',
    'grok-4-1-fast-non-reasoning',
    'grok-4-1-fast-reasoning',
  ),
  mistral: compatible(
    'https://api.mistral.ai/v1',
    'mistral-small-latest',
    'mistral-large-latest',
  ),
  groq: compatible(
    'https://api.groq.com/openai/v1',
    'llama-3.3-70b-versatile',
    'openai/gpt-oss-120b',
  ),
  cerebras: compatible(
    'https://api.cerebras.ai/v1',
    'gpt-oss-120b',
    'llama3.1-8b',
  ),
  github: {
    ...compatible(
      'https://models.github.ai/inference',
      'openai/gpt-4o-mini',
      'openai/gpt-4.1-mini',
    ),
    catalog: 'https://models.github.ai/catalog/models',
  },
  generic: { models: [] },
}

export function authHeaders({ provider, key }) {
  if (provider === 'gemini') return { 'x-goog-api-key': key }
  if (provider === 'claude')
    return {
      'x-api-key': key,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    }
  return { Authorization: 'Bearer ' + key }
}

export function modelOptions(provider, remote = []) {
  const local = new Set(providers[provider].models)
  const server = new Set(remote)
  return [...new Set([...local, ...server])].map((id) => ({
    id,
    label: [local.has(id) && '★', server.has(id) && '☁', id]
      .filter(Boolean)
      .join(' '),
  }))
}

export async function listModels(config, signal, trace = {}) {
  const { provider, key } = config
  if (provider === 'gemini') return listGeminiModels(key, signal, trace)
  const url = providers[provider].catalog
  if (!url) return []
  const response = await fetch(url, {
    headers: authHeaders(config),
    redirect: 'error',
    credentials: 'omit',
    cache: 'no-store',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.any([signal, AbortSignal.timeout(20000)]),
  })
  trace.http = response.status
  if (!response.ok) throw Error(t('Proveedor HTTP ') + response.status)
  const body = await response.json()
  const data = Array.isArray(body) ? body : body.data
  const ids = Array.isArray(data)
    ? data
        .map((item) => item?.id)
        .filter(
          (id) =>
            typeof id === 'string' && /^[a-z0-9._:/@+-]{1,200}$/i.test(id),
        )
    : []
  if (!ids.length) throw Error(t('No se pudo completar la lista de modelos.'))
  return [...new Set(ids)].sort()
}
