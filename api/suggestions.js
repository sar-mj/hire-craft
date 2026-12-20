export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const apiKey = process.env.AI_API_KEY ?? process.env.OPENROUTER_API_KEY

  const { resume = '', jd = '' } = req.body ?? {}
  if (resume.trim().length < 20 || jd.trim().length < 20) {
    return res.status(400).json({ error: 'Resume and job description are required' })
  }

  const endpoint = process.env.AI_ENDPOINT ?? 'https://openrouter.ai/api/v1/chat/completions'
  const model = process.env.AI_MODEL ?? 'qwen/qwen-2.5-7b-instruct'
  const prompt = `You review a resume against a job description and suggest changes. Work only from these resume sections: summary, experience, and skills. Do not invent experience or skills. First provide a concise AI profile summary of the candidate. Suggested changes may clarify wording, improve emphasis, reorder existing content, or identify missing JD requirements that should not be added unless the candidate genuinely has them. Return valid JSON only with this shape: {"profileSummary":"","suggestions":[{"section":"","type":"rewrite|emphasis|gap","current":"","suggestion":"","rationale":"","supported":true}]}.\nJob description:\n${jd}\n\nResume profile:\n${typeof resume === 'string' ? resume : JSON.stringify(resume)}`

  try {
    let content = ''
    if (apiKey) {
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

      if (!aiResponse.ok) {
        return res.status(502).json({ error: `AI provider returned ${aiResponse.status}`, providerMessage: await aiResponse.text() })
      }
      const payload = await aiResponse.json()
      content = payload.choices?.[0]?.message?.content ?? '{}'
    } else {
      const publicResponse = await fetch(`https://text.pollinations.ai/${encodeURIComponent(prompt)}`)
      if (!publicResponse.ok) {
        return res.status(502).json({ error: `Public AI provider returned ${publicResponse.status}` })
      }
      content = await publicResponse.text()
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
