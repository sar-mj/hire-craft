export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const apiKey = process.env.GROQ_API_KEY
  if (!apiKey) {
    return res.status(503).json({ error: 'GROQ_API_KEY is not configured.' })
  }

  const { resume = {}, jd = '' } = req.body ?? {}
  if (String(jd).trim().length < 20) {
    return res.status(400).json({ error: 'Job description is required.' })
  }

  const prompt = `Work only from the resume summary, experience, and skills below. Do not invent experience or skills. Provide a concise profileSummary and reviewable suggestions for the JD. Return valid JSON only.
Schema: {"profileSummary":"","suggestions":[{"section":"","type":"rewrite|emphasis|gap","current":"","suggestion":"","rationale":"","supported":true}]}

Job description:
${String(jd).slice(0, 8000)}

Resume summary:
${String(resume.summary ?? '').slice(0, 4000)}

Resume experience:
${String(resume.experience ?? '').slice(0, 8000)}

Resume skills:
${Array.isArray(resume.skills) ? resume.skills.join(', ') : String(resume.skills ?? '')}`

  try {
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: process.env.GROQ_MODEL ?? 'openai/gpt-oss-20b',
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [{ role: 'user', content: prompt }],
      }),
    })

    if (!response.ok) {
      return res.status(502).json({ error: `Groq returned ${response.status}`, providerMessage: await response.text() })
    }

    const payload = await response.json()
    const content = payload.choices?.[0]?.message?.content ?? '{}'
    try {
      return res.status(200).json(JSON.parse(content))
    } catch {
      return res.status(200).json({ suggestions: [], warning: 'AI returned non-JSON text', raw: content })
    }
  } catch (error) {
    return res.status(502).json({ error: error instanceof Error ? error.message : 'AI request failed' })
  }
}
