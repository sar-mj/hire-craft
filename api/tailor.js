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
  const prompt = `You are an expert role-analysis and resume-tailoring agent. Identify the primary role from explicit title/role language over incidental technologies. For skill comparison and tailoring priorities, use only the Required Skills and core required responsibilities/requirements sections. Ignore Nice to Have, Preferred, Optional, Bonus, Perks, Benefits, compensation, and other non-required sections. Technologies in those optional sections must not determine the primary role or be reported as required gaps. A "UI Engineer", "Frontend Engineer", or UI-development role that asks for React/HTML/CSS is frontend/UI even if backend technologies are mentioned optionally. Compare the resume's primary role to the JD role. Use only facts, experience, skills, and wording already present in the supplied resume; never invent qualifications or add skills. Return valid JSON only with this shape: {"tailoredResume":"...", "changes":["..."], "matchedSkills":["..."], "missingSkills":["..."], "careerMismatch":{"detected":false,"resumeDirection":"","jdDirection":"","warning":""}}. If roles are clearly different, set detected true and explain the deviation. Job description:\n${jd}\n\nResume:\n${resume}`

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
