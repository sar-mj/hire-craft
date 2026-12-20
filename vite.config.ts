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
    const apiKey = env.AI_API_KEY || env.OPENROUTER_API_KEY || process.env.AI_API_KEY || process.env.OPENROUTER_API_KEY
    try {
      const { resume = '', jd = '' } = await readJson(req)
      const prompt = `You review a resume against a job description and suggest changes. Work only from these resume sections: summary, experience, and skills. Do not invent experience or skills. First provide a concise AI profile summary of the candidate. Suggested changes may clarify wording, improve emphasis, reorder existing content, or identify missing JD requirements that should not be added unless the candidate genuinely has them. Return valid JSON only with this shape: {"profileSummary":"","suggestions":[{"section":"","type":"rewrite|emphasis|gap","current":"","suggestion":"","rationale":"","supported":true}]}.\nJob description:\n${jd}\n\nResume profile:\n${typeof resume === 'string' ? resume : JSON.stringify(resume)}`
      const endpoint = env.AI_ENDPOINT || process.env.AI_ENDPOINT || 'https://openrouter.ai/api/v1/chat/completions'
      const model = env.AI_MODEL || process.env.AI_MODEL || 'qwen/qwen-2.5-7b-instruct'
      let content = ''
      if (apiKey) {
        const aiResponse = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
          body: JSON.stringify({ model, temperature: 0.2, messages: [{ role: 'user', content: prompt }] }),
        })
        if (!aiResponse.ok) throw new Error(`AI provider returned ${aiResponse.status}`)
        const payload = await aiResponse.json() as { choices?: Array<{ message?: { content?: string } }> }
        content = payload.choices?.[0]?.message?.content ?? '{}'
      } else {
        const publicResponse = await fetch(`https://text.pollinations.ai/${encodeURIComponent(prompt)}`)
        if (!publicResponse.ok) throw new Error(`Public AI provider returned ${publicResponse.status}`)
        content = await publicResponse.text()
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
