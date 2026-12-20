export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const apiKey = process.env.AI_API_KEY ?? process.env.OPENROUTER_API_KEY
  if (!apiKey) {
    return res.status(503).json({ error: 'AI_API_KEY is not configured' })
  }

  const { resume = '', jd = '' } = req.body ?? {}
  if (resume.trim().length < 20 || jd.trim().length < 20) {
    return res.status(400).json({ error: 'Resume and job description are required' })
  }

  const endpoint = process.env.AI_ENDPOINT ?? 'https://openrouter.ai/api/v1/chat/completions'
  const model = process.env.AI_MODEL ?? 'qwen/qwen-2.5-7b-instruct'
  const prompt = `You are assessing and tailoring a resume. Use only facts, experience, skills, and wording already present in the supplied resume. Do not invent qualifications or add skills. First assess whether the resume's career direction materially differs from the job. Return valid JSON only with this shape: {"tailoredResume":"...", "changes":["..."], "matchedSkills":["..."], "missingSkills":["..."], "careerMismatch":{"detected":false,"resumeDirection":"","jdDirection":"","warning":""}}. If a clear career-direction mismatch exists, set detected true, explain it, and tailor only truthful, closely related emphasis already present in the resume rather than converting the resume into an unrelated role. Job description:\n${jd}\n\nResume:\n${resume}`

  try {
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
      const providerMessage = await aiResponse.text()
      return res.status(502).json({ error: `AI provider returned ${aiResponse.status}`, providerMessage })
    }

    const payload = await aiResponse.json()
    const content = payload.choices?.[0]?.message?.content ?? '{}'
    const jsonMatch = content.match(/\{[\s\S]*\}/)
    const parsed = JSON.parse(jsonMatch?.[0] ?? content)
    return res.status(200).json({ ...parsed, source: 'ai' })
  } catch (error) {
    return res.status(502).json({
      error: error instanceof Error ? error.message : 'AI request failed',
    })
  }
}
