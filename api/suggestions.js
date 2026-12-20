export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const openRouterKey = process.env.AI_API_KEY ?? process.env.OPENROUTER_API_KEY
  const huggingFaceToken = process.env.HF_API_TOKEN ?? process.env.HUGGINGFACE_API_TOKEN

  const { resume = '', jd = '' } = req.body ?? {}
  const resumeText = typeof resume === 'string' ? resume : JSON.stringify(resume)
  if (resumeText.trim().length < 20 || String(jd).trim().length < 20) {
    return res.status(400).json({ error: 'Resume and job description are required' })
  }

  if (!openRouterKey && !huggingFaceToken) {
    return res.status(503).json({ error: 'Configure OPENROUTER_API_KEY/AI_API_KEY or HF_API_TOKEN for AI suggestions.' })
  }
  const safeResume = resumeText.slice(0, 12000)
  const safeJd = String(jd).slice(0, 8000)
  const prompt = `You review a resume against a job description and suggest changes. Work only from these resume sections: summary, experience, and skills. Do not invent experience or skills. First provide a concise AI profile summary of the candidate. Suggested changes may clarify wording, improve emphasis, reorder existing content, or identify missing JD requirements that should not be added unless the candidate genuinely has them. Return valid JSON only with this shape: {"profileSummary":"","suggestions":[{"section":"","type":"rewrite|emphasis|gap","current":"","suggestion":"","rationale":"","supported":true}]}.\nJob description:\n${safeJd}\n\nResume profile:\n${safeResume}`

  try {
    let content = ''
    if (openRouterKey) {
      const aiResponse = await fetch(process.env.AI_ENDPOINT ?? 'https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openRouterKey}`,
          ...(process.env.AI_SITE_URL ? { 'HTTP-Referer': process.env.AI_SITE_URL } : {}),
          ...(process.env.AI_APP_NAME ? { 'X-Title': process.env.AI_APP_NAME } : {}),
        },
        body: JSON.stringify({
          model: process.env.AI_MODEL ?? 'qwen/qwen-2.5-7b-instruct',
          temperature: 0.2,
          messages: [{ role: 'user', content: prompt }],
        }),
      })

      if (!aiResponse.ok) {
        return res.status(502).json({ error: `AI provider returned ${aiResponse.status}`, providerMessage: await aiResponse.text() })
      }
      const payload = await aiResponse.json()
      content = payload.choices?.[0]?.message?.content ?? '{}'
    } else {
      const hfResponse = await fetch(process.env.HF_ENDPOINT ?? 'https://router.huggingface.co/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${huggingFaceToken}` },
        body: JSON.stringify({
          model: process.env.HF_MODEL ?? 'Qwen/Qwen2.5-7B-Instruct',
          temperature: 0.2,
          messages: [{ role: 'user', content: prompt }],
        }),
      })
      if (!hfResponse.ok) {
        return res.status(502).json({ error: `Hugging Face returned ${hfResponse.status}`, providerMessage: await hfResponse.text() })
      }
      const payload = await hfResponse.json()
      content = payload.choices?.[0]?.message?.content ?? '{}'
    }
    const match = content.match(/\{[\s\S]*\}/)
    const rawJson = match?.[0] ?? content
    try {
      return res.status(200).json(JSON.parse(rawJson))
    } catch {
      return res.status(200).json({ suggestions: [], warning: 'AI returned non-JSON text', raw: content })
    }
  } catch (error) {
    return res.status(502).json({ error: error instanceof Error ? error.message : 'AI request failed' })
  }
}
