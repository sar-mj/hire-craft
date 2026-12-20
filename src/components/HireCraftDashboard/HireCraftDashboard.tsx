import { useState } from 'react'
import type { ChangeEvent } from 'react'
import * as pdfjs from 'pdfjs-dist'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { APP_CONFIG, APP_TEXT } from '../../constants/app'
import { atsScore, compareRequiredRequirements, mentionedSkills, mismatchDetails, requiredJdText } from '../../utils/resumeAnalysis'
import { Sidebar } from '../Sidebar/Sidebar'
import { Workspace, type ResumeSuggestion } from '../Workspace/Workspace'
import './HireCraftDashboard.scss'

pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl

export function HireCraftDashboard() {
  const [resume, setResume] = useState('')
  const [jd, setJd] = useState('')
  const [resumeName, setResumeName] = useState('')
  const [error, setError] = useState('')
  const [suggestions, setSuggestions] = useState<ResumeSuggestion[]>([])
  const [suggestionError, setSuggestionError] = useState('')
  const [isSuggesting, setIsSuggesting] = useState(false)

  const ready = resume.trim().length > APP_CONFIG.resumeMinimumLength && jd.trim().length > APP_CONFIG.jdMinimumLength
  const liveAtsScore = atsScore(resume, jd)
  const frameworkMismatch = mismatchDetails(resume, jd)
  const resumeSkills = mentionedSkills(resume)
  const jdSkills = mentionedSkills(requiredJdText(jd))
  const skillGaps = jdSkills.filter((skill) => !resumeSkills.includes(skill))
  const matchedSkills = jdSkills.filter((skill) => resumeSkills.includes(skill))
  const skillCoverage = jdSkills.length ? Math.round((matchedSkills.length / jdSkills.length) * 100) : 0
  const requirements = compareRequiredRequirements(resume, jd)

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
        const pages = await Promise.all(Array.from({ length: document.numPages }, (_, index) => document.getPage(index + 1)))
        const pageTexts = await Promise.all(pages.map(async (page) => {
          const content = await page.getTextContent()
          return content.items.map((item) => ('str' in item ? item.str : '')).join(' ')
        }))
        setResume(pageTexts.join('\n\n'))
      } else {
        setError(APP_TEXT.uploadError)
      }
    } catch {
      setResume('')
      setError(APP_TEXT.readError)
    }
  }

  async function suggestChanges() {
    if (!ready) return
    setIsSuggesting(true)
    setSuggestionError('')
    setSuggestions([])
    try {
      const response = await fetch('/api/suggestions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resume, jd }),
      })
      const rawPayload = await response.text()
      let payload: { error?: string; suggestions?: ResumeSuggestion[] } = {}
      if (rawPayload) {
        try {
          payload = JSON.parse(rawPayload)
        } catch {
          throw new Error(`AI service returned invalid JSON: ${rawPayload.slice(0, 160)}`)
        }
      }
      if (!response.ok) throw new Error(payload.error || 'AI suggestions unavailable')
      setSuggestions(Array.isArray(payload.suggestions) ? payload.suggestions : [])
    } catch (suggestError) {
      setSuggestionError(suggestError instanceof Error ? suggestError.message : 'AI suggestions unavailable')
    } finally {
      setIsSuggesting(false)
    }
  }

  return (
    <div className="app-shell">
      <Sidebar />
      <main>
        <header className="topbar">
          <div><p>{APP_TEXT.workspaceEyebrow}</p><h1>{APP_TEXT.title}</h1></div>
          <div className="status"><i /> {APP_TEXT.status}</div>
        </header>
        <Workspace
          resume={resume}
          jd={jd}
          resumeName={resumeName}
          error={error}
          ready={ready}
          liveAtsScore={liveAtsScore}
          skillCoverage={skillCoverage}
          matchedSkillCount={matchedSkills.length}
          missingSkillCount={skillGaps.length}
          frameworkMismatch={frameworkMismatch.jdOnly}
          skillGaps={skillGaps}
          requirements={requirements}
          suggestions={suggestions}
          isSuggesting={isSuggesting}
          suggestionError={suggestionError}
          onResumeChange={setResume}
          onJdChange={setJd}
          onResumeFile={readResume}
          onSuggest={suggestChanges}
        />
      </main>
    </div>
  )
}
