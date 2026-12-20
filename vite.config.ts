import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Connect } from 'vite'

function readJson(req: Connect.IncomingMessage) {
  return new Promise<{ resume?: unknown; jd?: string }>((resolve, reject) => {
    let body = ''
    req.on('data', (chunk) => { body += chunk })
    req.on('end', () => {
      try { resolve(JSON.parse(body)) } catch (error) { reject(error) }
    })
  })
}

function suggestionsMiddleware(env: Record<string, string>) {
  return async (req: Connect.IncomingMessage, res: { statusCode: number; setHeader: (name: string, value: string) => void; end: (value: string) => void }, next: () => void) => {
    if (req.method !== 'POST') return next()
    const openRouterKey = env.AI_API_KEY || env.OPENROUTER_API_KEY || process.env.AI_API_KEY || process.env.OPENROUTER_API_KEY
    const huggingFaceToken = env.HF_API_TOKEN || env.HUGGINGFACE_API_TOKEN || process.env.HF_API_TOKEN || process.env.HUGGINGFACE_API_TOKEN
    try {
      const { resume = '', jd = '' } = await readJson(req)
      if (!openRouterKey && !huggingFaceToken) {
        res.statusCode = 503
        res.setHeader('Content-Type', 'application/json')
        res.end(JSON.stringify({ error: 'Configure OPENROUTER_API_KEY/AI_API_KEY or HF_API_TOKEN for AI suggestions.' }))
        return
      }
      const resumeText = typeof resume === 'string' ? resume : JSON.stringify(resume)
      const safeResume = resumeText.slice(0, 12000)
      const safeJd = String(jd).slice(0, 8000)
      const prompt = `You review a resume against a job description and suggest changes. Work only from these resume sections: summary, experience, and skills. Do not invent experience or skills. First provide a concise AI profile summary of the candidate. Suggested changes may clarify wording, improve emphasis, reorder existing content, or identify missing JD requirements that should not be added unless the candidate genuinely has them. Return valid JSON only with this shape: {"profileSummary":"","suggestions":[{"section":"","type":"rewrite|emphasis|gap","current":"","suggestion":"","rationale":"","supported":true}]}.\nJob description:\n${safeJd}\n\nResume profile:\n${safeResume}`
      let content = ''
      if (openRouterKey) {
        const aiResponse = await fetch(env.AI_ENDPOINT || process.env.AI_ENDPOINT || 'https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${openRouterKey}` },
          body: JSON.stringify({ model: env.AI_MODEL || process.env.AI_MODEL || 'qwen/qwen-2.5-7b-instruct', temperature: 0.2, messages: [{ role: 'user', content: prompt }] }),
        })
        if (!aiResponse.ok) throw new Error(`AI provider returned ${aiResponse.status}`)
        const payload = await aiResponse.json() as { choices?: Array<{ message?: { content?: string } }> }
        content = payload.choices?.[0]?.message?.content ?? '{}'
      } else {
        const hfResponse = await fetch(env.HF_ENDPOINT || process.env.HF_ENDPOINT || 'https://router.huggingface.co/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${huggingFaceToken}` },
          body: JSON.stringify({ model: env.HF_MODEL || process.env.HF_MODEL || 'Qwen/Qwen2.5-7B-Instruct', temperature: 0.2, messages: [{ role: 'user', content: prompt }] }),
        })
        if (!hfResponse.ok) throw new Error(`Hugging Face returned ${hfResponse.status}`)
        const payload = await hfResponse.json() as { choices?: Array<{ message?: { content?: string } }> }
        content = payload.choices?.[0]?.message?.content ?? '{}'
      }
      const match = content.match(/\{[\s\S]*\}/)
      const rawJson = match?.[0] ?? content
      let parsed: unknown = { suggestions: [] }
      try {
        parsed = JSON.parse(rawJson)
      } catch {
        parsed = { suggestions: [], warning: 'AI returned non-JSON text', raw: content }
      }
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify(parsed))
    } catch (error) {
      res.statusCode = 502
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify({ error: error instanceof Error ? error.message : 'AI request failed' }))
    }
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    devtools: { apply: 'serve' },
    plugins: [
      react(),
      {
        name: 'hirecraft-suggestions-api',
        configureServer(server) {
          server.middlewares.use('/api/suggestions', suggestionsMiddleware(env))
        },
        configurePreviewServer(server) {
          server.middlewares.use('/api/suggestions', suggestionsMiddleware(env))
        },
      },
    ],
  }
})
