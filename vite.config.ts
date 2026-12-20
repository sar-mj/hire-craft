import react from '@vitejs/plugin-react'
import { defineConfig, type Connect } from 'vite'

function readJson(req: Connect.IncomingMessage) {
  return new Promise<{ resume?: string; jd?: string }>((resolve, reject) => {
    let body = ''
    req.on('data', (chunk) => { body += chunk })
    req.on('end', () => {
      try { resolve(JSON.parse(body)) } catch (error) { reject(error) }
    })
  })
}

function aiMiddleware() {
  return async (req: Connect.IncomingMessage, res: { statusCode: number; setHeader: (name: string, value: string) => void; end: (value: string) => void }, next: () => void) => {
    if (req.method !== 'POST') return next()
    const apiKey = process.env.AI_API_KEY ?? process.env.OPENROUTER_API_KEY
    const endpoint = process.env.AI_ENDPOINT ?? 'https://openrouter.ai/api/v1/chat/completions'
    const model = process.env.AI_MODEL ?? 'qwen/qwen-2.5-7b-instruct'
    if (!apiKey) {
      res.statusCode = 503
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify({ error: 'AI_API_KEY is not configured' }))
      return
    }

    try {
      const { resume = '', jd = '' } = await readJson(req)
      const prompt = `You are an expert role-analysis and resume-tailoring agent. Identify the primary role from explicit title/role language over incidental technologies. For skill comparison and tailoring priorities, use only Required Skills and core required responsibilities/requirements sections. Ignore Nice to Have, Preferred, Optional, Bonus, Perks, Benefits, compensation, and other non-required sections. Optional technologies must not determine the primary role or be reported as required gaps. A UI Engineer or Frontend Engineer role requiring React/HTML/CSS is frontend/UI even if backend technologies are mentioned optionally. Compare the resume's primary role to the JD role. Use only facts, experience, skills, and wording already present in the supplied resume; never invent qualifications or add skills. Return valid JSON only with this shape: {"tailoredResume":"...", "changes":["..."], "matchedSkills":["..."], "missingSkills":["..."], "careerMismatch":{"detected":false,"resumeDirection":"","jdDirection":"","warning":""}}. Job description:\n${jd}\n\nResume:\n${resume}`
      const aiResponse = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
          ...(process.env.AI_SITE_URL ? { 'HTTP-Referer': process.env.AI_SITE_URL } : {}),
          ...(process.env.AI_APP_NAME ? { 'X-Title': process.env.AI_APP_NAME } : {}),
        },
        body: JSON.stringify({
          model,
          temperature: 0.2,
          messages: [{ role: 'user', content: prompt }],
        }),
      })
      if (!aiResponse.ok) throw new Error(`AI provider returned ${aiResponse.status}`)
      const payload = await aiResponse.json() as { choices?: Array<{ message?: { content?: string } }> }
      const content = payload.choices?.[0]?.message?.content ?? '{}'
      const jsonMatch = content.match(/\{[\s\S]*\}/)
      const parsed = JSON.parse(jsonMatch?.[0] ?? content)
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify({ ...parsed, source: 'ai' }))
    } catch (error) {
      res.statusCode = 502
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify({ error: error instanceof Error ? error.message : 'AI request failed' }))
    }
  }
}

export default defineConfig({
  devtools: { apply: 'serve' },
  plugins: [
    react(),
    {
      name: 'hirecraft-tailor-api',
      configureServer(server) {
        server.middlewares.use('/api/tailor', aiMiddleware())
      },
      configurePreviewServer(server) {
        server.middlewares.use('/api/tailor', aiMiddleware())
      },
    },
  ],
})
