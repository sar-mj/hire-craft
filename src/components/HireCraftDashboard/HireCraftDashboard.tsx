import { useState } from 'react'
import type { ChangeEvent } from 'react'
import * as pdfjs from 'pdfjs-dist'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { APP_CONFIG, APP_TEXT } from '../../constants/app'
import { atsScore, compareRequiredRequirements, extractProfileSections, mentionedSkills, mismatchDetails, requiredJdText } from '../../utils/resumeAnalysis'
import { createBrowserAi, parseBrowserAiJson } from '../../utils/browserAi'
import { Sidebar } from '../Sidebar/Sidebar'
import { Workspace, type ResumeSuggestion } from '../Workspace/Workspace'
import './HireCraftDashboard.scss'

pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl

export function HireCraftDashboard() {
  const [resume, setResume] = useState('')
  const [fullResume, setFullResume] = useState('')
  const [jd, setJd] = useState('')
  const [resumeName, setResumeName] = useState('')
  const [error, setError] = useState('')
  const [suggestions, setSuggestions] = useState<ResumeSuggestion[]>([])
  const [profileSummary, setProfileSummary] = useState('')
  const [suggestionError, setSuggestionError] = useState('')
  const [isSuggesting, setIsSuggesting] = useState(false)
  const [modelStatus, setModelStatus] = useState('')

  const analysisResume = fullResume || resume
  const ready = analysisResume.trim().length > APP_CONFIG.resumeMinimumLength && jd.trim().length > APP_CONFIG.jdMinimumLength
  const liveAtsScore = atsScore(analysisResume, jd)
  const frameworkMismatch = mismatchDetails(analysisResume, jd)
  const resumeSkills = mentionedSkills(analysisResume)
  const jdSkills = mentionedSkills(requiredJdText(jd))
  const skillGaps = jdSkills.filter((skill) => !resumeSkills.includes(skill))
  const matchedSkills = jdSkills.filter((skill) => resumeSkills.includes(skill))
  const skillCoverage = jdSkills.length ? Math.round((matchedSkills.length / jdSkills.length) * 100) : 0
  const requirements = compareRequiredRequirements(analysisResume, jd)

  function setParsedResume(text: string) {
    setFullResume(text)
    setResume(extractProfileSections(text).displayText)
  }

  function setManualResume(text: string) {
    setFullResume(text)
    setResume(text)
  }

  async function readResume(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    setResumeName(file.name)
    setError('')
    try {
      if (file.type === 'text/plain' || file.name.toLowerCase().endsWith('.txt')) {
        setParsedResume(await file.text())
      } else if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
        const document = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise
        const pages = await Promise.all(Array.from({ length: document.numPages }, (_, index) => document.getPage(index + 1)))
        const pageTexts = await Promise.all(pages.map(async (page) => {
          const content = await page.getTextContent()
          return content.items.map((item) => ('str' in item ? item.str : '')).join(' ')
        }))
        setParsedResume(pageTexts.join('\n\n'))
      } else {
        setError(APP_TEXT.uploadError)
      }
    } catch {
      setResume('')
      setFullResume('')
      setError(APP_TEXT.readError)
    }
  }

  async function suggestChanges() {
    if (!ready) return
    setIsSuggesting(true)
    setSuggestionError('')
    setSuggestions([])
    setProfileSummary('')
    try {
      const profile = extractProfileSections(analysisResume)
      const prompt = `Work only from the resume summary, experience, and skills below. Do not invent experience or skills. Provide a concise profileSummary and reviewable suggestions for the JD. Return valid JSON only.
Schema: {"profileSummary":"","suggestions":[{"section":"","type":"rewrite|emphasis|gap","current":"","suggestion":"","rationale":"","supported":true}]}

Job description:
${jd.slice(0, 8000)}

Resume summary:
${profile.summary.slice(0, 4000)}

Resume experience:
${profile.experience.slice(0, 8000)}

Resume skills:
${profile.skills.join(', ')}`
      const engine = await createBrowserAi(setModelStatus)
      setModelStatus('Generating suggestions...')
      const reply = await engine.chat.completions.create({
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.2,
        max_tokens: 1200,
      })
      const payload = parseBrowserAiJson(reply.choices[0]?.message?.content ?? '')
      setSuggestions(Array.isArray(payload.suggestions) ? payload.suggestions : [])
      setProfileSummary(payload.profileSummary || '')
    } catch (suggestError) {
      setSuggestionError(suggestError instanceof Error ? suggestError.message : 'AI suggestions unavailable')
    } finally {
      setIsSuggesting(false)
      setModelStatus('')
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
          profileSummary={profileSummary}
          modelStatus={modelStatus}
          isSuggesting={isSuggesting}
          suggestionError={suggestionError}
          onResumeChange={setManualResume}
          onJdChange={setJd}
          onResumeFile={readResume}
          onSuggest={suggestChanges}
        />
      </main>
    </div>
  )
}
