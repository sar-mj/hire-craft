import { useMemo, useState } from 'react'
import type { ChangeEvent } from 'react'
import * as pdfjs from 'pdfjs-dist'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import './App.css'

pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl

type TailoringResult = {
  tailoredResume: string
  changes: string[]
  matchedSkills: string[]
  missingSkills: string[]
  source: 'ai' | 'local'
}

const STOP_WORDS = new Set([
  'about', 'above', 'after', 'also', 'and', 'are', 'as', 'at', 'be', 'been',
  'but', 'by', 'for', 'from', 'have', 'in', 'is', 'it', 'of', 'on', 'or',
  'our', 'the', 'their', 'this', 'to', 'will', 'with', 'you', 'your',
])

function extractKeywords(text: string) {
  const counts = new Map<string, number>()
  for (const raw of text.toLowerCase().match(/[a-z][a-z0-9+#.-]{2,}/g) ?? []) {
    const word = raw.replace(/[.-]+$/g, '')
    if (!STOP_WORDS.has(word)) counts.set(word, (counts.get(word) ?? 0) + 1)
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 18)
    .map(([word]) => word)
}

function atsScore(resume: string, jd: string) {
  const keywords = extractKeywords(jd)
  if (!keywords.length) return 0
  const resumeLower = resume.toLowerCase()
  const matched = keywords.filter((keyword) => resumeLower.includes(keyword)).length
  return Math.round((matched / keywords.length) * 100)
}

const CAREER_FAMILIES = {
  frontend: ['frontend', 'front-end', 'react', 'vue', 'angular', 'javascript', 'typescript', 'html', 'css', 'tailwind', 'ui'],
  backend: ['backend', 'back-end', 'node', 'nodejs', 'python', 'java', 'go', 'golang', 'api', 'apis', 'sql', 'postgres', 'database', 'microservices', 'spring', 'django', 'fastapi'],
  data: ['data scientist', 'machine learning', 'python', 'pandas', 'sql', 'statistics', 'tensorflow', 'pytorch', 'analytics'],
  devops: ['devops', 'sre', 'kubernetes', 'docker', 'terraform', 'ci/cd', 'aws', 'azure', 'linux', 'jenkins'],
}

const TECHNOLOGIES = [
  'react', 'reactjs', 'vue', 'angular', 'svelte', 'next.js', 'html', 'css', 'tailwind',
  'node', 'node.js', 'express', 'nestjs', 'spring', 'spring boot', 'django', 'flask',
  'fastapi', '.net', 'java', 'python', 'go', 'golang', 'postgresql', 'mysql', 'mongodb',
  'redis', 'kubernetes', 'docker', 'terraform', 'aws', 'azure', 'gcp',
]

function mentionedTerms(text: string, terms: string[]) {
  const lower = text.toLowerCase()
  return [...new Set(terms.filter((term) => lower.includes(term)))]
}

function mismatchDetails(resume: string, jd: string) {
  const resumeTech = mentionedTerms(resume, TECHNOLOGIES)
  const jdTech = mentionedTerms(jd, TECHNOLOGIES)
  return {
    resumeOnly: resumeTech.filter((term) => !jdTech.includes(term)),
    jdOnly: jdTech.filter((term) => !resumeTech.includes(term)),
  }
}

function careerDirection(text: string) {
  const lower = ` ${text.toLowerCase()} `
  const scores = Object.entries(CAREER_FAMILIES).map(([name, terms]) => ({
    name,
    score: terms.reduce((total, term) => total + (lower.includes(` ${term} `) || lower.includes(term) ? 1 : 0), 0),
  }))
  return scores.sort((a, b) => b.score - a.score)
}

function careerMismatch(resume: string, jd: string) {
  const resumeDirection = careerDirection(resume)[0]
  const jdDirection = careerDirection(jd)[0]
  if (!resumeDirection.score || !jdDirection.score || resumeDirection.name === jdDirection.name) return null
  return {
    resumeDirection: resumeDirection.name,
    jdDirection: jdDirection.name,
  }
}

function localTailor(resume: string, jd: string): TailoringResult {
  const resumeLower = resume.toLowerCase()
  const jdKeywords = extractKeywords(jd)
  const matched = jdKeywords.filter((keyword) => resumeLower.includes(keyword))
  const missing = jdKeywords.filter((keyword) => !resumeLower.includes(keyword)).slice(0, 8)
  const emphasis = matched.slice(0, 6)
  const tailoredResume = emphasis.length
    ? `TARGETED PROFESSIONAL SUMMARY\n${resume.trim().split(/\n\s*\n/)[0]}\n\nAlignment focus: ${emphasis.join(', ')}.\n\n${resume.trim()}`
    : resume.trim()

  return {
    tailoredResume,
    changes: [
      'Organized the existing experience around the strongest JD matches.',
      'Added an alignment focus using only terms present in the supplied resume.',
      'Kept the candidate’s original responsibilities and qualifications intact.',
    ],
    matchedSkills: matched,
    missingSkills: missing,
    source: 'local',
  }
}

function App() {
  const [resume, setResume] = useState('')
  const [jd, setJd] = useState('')
  const [resumeName, setResumeName] = useState('')
  const [result, setResult] = useState<TailoringResult | null>(null)
  const [isWorking, setIsWorking] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)

  const ready = resume.trim().length > 20 && jd.trim().length > 20
  const wordCount = useMemo(
    () => (result?.tailoredResume.match(/\S+/g) ?? []).length,
    [result],
  )
  const liveAtsScore = atsScore(resume, jd)
  const tailoredAtsScore = result ? atsScore(result.tailoredResume, jd) : null
  const mismatch = careerMismatch(resume, jd)
  const frameworkMismatch = mismatchDetails(resume, jd)
  const jdKeywords = extractKeywords(jd)
  const resumeLower = resume.toLowerCase()
  const skillGaps = jdKeywords.filter((keyword) => !resumeLower.includes(keyword)).slice(0, 12)

  async function readResume(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    setResumeName(file.name)
    setError('')
    try {
      if (file.type === 'text/plain' || file.name.toLowerCase().endsWith('.txt')) {
        setResume(await file.text())
      } else if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
        const document = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise
        const pages = await Promise.all(
          Array.from({ length: document.numPages }, (_, index) => document.getPage(index + 1)),
        )
        const pageTexts = await Promise.all(
          pages.map(async (page) => {
            const content = await page.getTextContent()
            return content.items
              .map((item) => ('str' in item ? item.str : ''))
              .join(' ')
          }),
        )
        setResume(pageTexts.join('\n\n'))
      } else {
        setError('Upload a .txt or .pdf resume, or paste your resume text below.')
      }
    } catch {
      setResume('')
      setError('Could not read this resume file. Try another PDF or paste the text below.')
    }
  }

  async function tailorResume() {
    if (!ready) return
    setIsWorking(true)
    setError('')
    setResult(null)
    try {
      const response = await fetch('/api/tailor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resume, jd }),
      })
      if (!response.ok) throw new Error('AI service unavailable')
      setResult(await response.json())
    } catch {
      setResult(localTailor(resume, jd))
    } finally {
      setIsWorking(false)
    }
  }

  async function copyResult() {
    if (!result) return
    await navigator.clipboard.writeText(result.tailoredResume)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1600)
  }

  function downloadResult() {
    if (!result) return
    const url = URL.createObjectURL(new Blob([result.tailoredResume], { type: 'text/plain' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'tailored-resume.txt'
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand"><span>H</span> HireCraft</div>
        <nav>
          <a className="active" href="#workspace">Resume workspace</a>
          <a href="#history">History</a>
          <a href="#settings">Settings</a>
        </nav>
        <div className="sidebar-note">
          <strong>Grounded tailoring</strong>
          <span>Uses only experience already in your resume.</span>
        </div>
      </aside>

      <main>
        <header className="topbar">
          <div>
            <p>Resume workspace</p>
            <h1>Tailor your resume</h1>
          </div>
          <div className="status"><i /> AI assistant ready</div>
        </header>

        <section className="workspace" id="workspace">
          <div className="intro">
            <div>
              <span className="eyebrow">Job-specific resume</span>
              <h2>Match the role. Keep your truth.</h2>
            </div>
            <p>Paste both documents and HireCraft will align the language, structure, and emphasis to the job description.</p>
          </div>

          <div className="input-grid">
            <section className="document-card">
              <div className="card-heading">
                <div><span>1</span><h3>Job description</h3></div>
                <small>{jd.trim() ? `${jd.trim().split(/\s+/).length} words` : 'Required'}</small>
              </div>
              <textarea
                value={jd}
                onChange={(event) => setJd(event.target.value)}
                placeholder={'Paste the job description here...\n\nResponsibilities, requirements, tools, and qualifications.'}
              />
            </section>

            <section className="document-card">
              <div className="card-heading">
                <div><span>2</span><h3>Your resume</h3></div>
                <label className="upload">
                  <input type="file" accept=".txt,text/plain,.pdf,application/pdf" onChange={readResume} />
                  Upload resume
                </label>
              </div>
              {resumeName && <div className="file-name">{resumeName}</div>}
              <textarea
                value={resume}
                onChange={(event) => setResume(event.target.value)}
                placeholder={'Paste your resume here...\n\nInclude the experience, achievements, and skills you actually have.'}
              />
            </section>
          </div>

          {error && <div className="error">{error}</div>}
          {mismatch && (
            <div className="career-warning">
              <strong>Possible career-direction deviation</strong>
              <p>Your resume appears focused on <b>{mismatch.resumeDirection}</b>, while the job appears to focus on <b>{mismatch.jdDirection}</b>. Tailoring will not turn an unrelated career profile into this role or add missing skills.</p>
              <small>Review the mismatches below. Consider choosing a role aligned with your existing experience unless you genuinely have the required {mismatch.jdDirection} experience.</small>
            </div>
          )}
          {ready && (
            <section className="gap-analysis" aria-label="Mismatch analysis">
              <h3>Mismatch analysis</h3>
              <div className="gap-grid">
                <div>
                  <span>Role mismatch</span>
                  {mismatch
                    ? <p><b>{mismatch.resumeDirection}</b> resume vs <b>{mismatch.jdDirection}</b> role</p>
                    : <p>No strong role-family mismatch detected</p>}
                </div>
                <div>
                  <span>Framework mismatch</span>
                  {frameworkMismatch.jdOnly.length
                    ? <p>JD frameworks/tools not found: <b>{frameworkMismatch.jdOnly.join(', ')}</b></p>
                    : <p>No strong framework mismatch detected</p>}
                </div>
                <div>
                  <span>Skill mismatch</span>
                  {skillGaps.length
                    ? <p>JD terms not found in resume: <b>{skillGaps.join(', ')}</b></p>
                    : <p>No extracted skill gap detected</p>}
                </div>
              </div>
            </section>
          )}
          {ready && (
            <div className="ats-preview">
              <div>
                <span>Estimated ATS match</span>
                <strong>{liveAtsScore}%</strong>
              </div>
              <div className="ats-track"><i style={{ width: `${liveAtsScore}%` }} /></div>
              <small>Keyword overlap estimate · not a proprietary ATS score</small>
            </div>
          )}
          <div className="action-row">
            <p><strong>No invented experience.</strong> Skills outside your resume are identified, never added.</p>
            <button className="tailor-button" disabled={!ready || isWorking || Boolean(mismatch)} onClick={tailorResume}>
              {isWorking ? <><i className="spinner" /> Tailoring…</> : mismatch ? 'Tailoring paused' : <><b>✦</b> Tailor resume</>}
            </button>
            {mismatch && (
              <button className="secondary-button" type="button" onClick={() => document.querySelector('.gap-analysis')?.scrollIntoView({ behavior: 'smooth' })}>
                View mismatch report
              </button>
            )}
          </div>
        </section>

        {result && (
          <section className="result-grid">
            <div className="ats-result">
              <div>
                <span>Estimated ATS match</span>
                <strong>{tailoredAtsScore}%</strong>
              </div>
              <div className="ats-track"><i style={{ width: `${tailoredAtsScore ?? 0}%` }} /></div>
              <small>{tailoredAtsScore !== null && tailoredAtsScore > liveAtsScore ? `${tailoredAtsScore - liveAtsScore} point improvement after tailoring` : 'Keyword overlap estimate · not a proprietary ATS score'}</small>
            </div>
            <article className="result-card">
              <div className="result-heading">
                <div>
                  <span className="eyebrow">Tailored result</span>
                  <h2>Your resume</h2>
                </div>
                <div className="result-actions">
                  <button onClick={copyResult}>{copied ? 'Copied!' : 'Copy'}</button>
                  <button onClick={downloadResult}>Download</button>
                </div>
              </div>
              <div className="tailoring-review">
                <strong>Tailoring review</strong>
                {result.missingSkills.length > 0 && (
                  <div className="removed-items">
                    {result.missingSkills.map((item) => (
                      <span key={item}><s>{item}</s> <small>not added: missing from resume</small></span>
                    ))}
                  </div>
                )}
                {result.changes.map((change) => <p key={change}>Recommendation: {change}</p>)}
              </div>
              <div className="resume-output">{result.tailoredResume}</div>
              <div className="result-footer">{wordCount} words · {result.source === 'ai' ? 'AI tailored' : 'Local alignment fallback'}</div>
            </article>

            <aside className="analysis">
              <h3>Alignment report</h3>
              <div className="stat">
                <span>{result.matchedSkills.length}</span>
                <p>matched terms from your resume</p>
              </div>
              <h4>Matched</h4>
              <div className="tags">{result.matchedSkills.map((skill) => <span key={skill}>{skill}</span>)}</div>
              <h4>JD terms not found</h4>
              <div className="tags missing">{result.missingSkills.map((skill) => <span key={skill}>{skill}</span>)}</div>
              {result.missingSkills.length > 0 && <p className="caution">Do not add these unless they are truthful and belong in your resume.</p>}
              <h4>What changed</h4>
              <ul>{result.changes.map((change) => <li key={change}>{change}</li>)}</ul>
              <h4>Tailoring guardrails</h4>
              {result.missingSkills.length ? (
                <div className="struck-items">
                  {result.missingSkills.map((item) => <div key={item}><s>{item}</s><span>Not added — not found in resume</span></div>)}
                </div>
              ) : <p className="caution">No extracted JD terms were excluded.</p>}
              <h4>Recommendations</h4>
              <ul className="recommendations">
                {result.missingSkills.slice(0, 5).map((item) => <li key={item}>Only add <b>{item}</b> if you genuinely have experience with it.</li>)}
                {mismatch && <li>Consider roles aligned with your {mismatch.resumeDirection} experience or acquire and document relevant {mismatch.jdDirection} experience before applying.</li>}
              </ul>
            </aside>
          </section>
        )}
      </main>
    </div>
  )
}

export default App
