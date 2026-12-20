import type { ChangeEvent } from 'react'
import { ACCEPTED_RESUME_TYPES, APP_CONFIG, APP_TEXT } from '../../constants/app'
import type { RequirementsComparison } from '../../utils/resumeAnalysis'

export type ResumeSuggestion = {
  section: string
  type: 'rewrite' | 'emphasis' | 'gap'
  current?: string
  suggestion: string
  rationale: string
  supported: boolean
}
import { AtsGauge } from '../AtsGauge/AtsGauge'
import './Workspace.scss'

type Props = {
  resume: string
  jd: string
  resumeName: string
  error: string
  ready: boolean
  liveAtsScore: number
  skillCoverage: number
  matchedSkillCount: number
  missingSkillCount: number
  frameworkMismatch: string[]
  skillGaps: string[]
  requirements: RequirementsComparison
  suggestions: ResumeSuggestion[]
  profileSummary: string
  modelStatus: string
  isSuggesting: boolean
  suggestionError: string
  onResumeChange: (value: string) => void
  onJdChange: (value: string) => void
  onResumeFile: (event: ChangeEvent<HTMLInputElement>) => void
  onSuggest: () => void
}

export function Workspace(props: Props) {
  const wordCount = (text: string) => text.trim() ? text.trim().split(/\s+/).length : 0
  return (
    <section className="workspace" id="workspace">
      <div className="intro">
        <div>
          <span className="eyebrow">{APP_TEXT.introEyebrow}</span>
          <h2>{APP_TEXT.introTitle}</h2>
        </div>
        <p>{APP_TEXT.introDescription}</p>
      </div>

      <div className="input-grid">
        <section className="document-card">
          <div className="card-heading">
            <div><span>{APP_CONFIG.jdStepNumber}</span><h3>{APP_TEXT.jdTitle}</h3></div>
            <small>{props.jd.trim() ? `${wordCount(props.jd)} ${APP_TEXT.words}` : APP_TEXT.required}</small>
          </div>
          <textarea value={props.jd} onChange={(event) => props.onJdChange(event.target.value)} placeholder={APP_TEXT.jdPlaceholder} />
        </section>

        <section className="document-card">
          <div className="card-heading">
            <div><span>{APP_CONFIG.resumeStepNumber}</span><h3>{APP_TEXT.resumeTitle}</h3></div>
            <label className="upload">
              <input type="file" accept={ACCEPTED_RESUME_TYPES} onChange={props.onResumeFile} />
              {APP_TEXT.uploadResume}
            </label>
          </div>
          {props.resumeName && <div className="file-name">{props.resumeName}</div>}
          <textarea value={props.resume} onChange={(event) => props.onResumeChange(event.target.value)} placeholder={APP_TEXT.resumePlaceholder} />
        </section>
      </div>

      {props.error && <div className="error">{props.error}</div>}
      {props.ready && (
        <section className="gap-analysis" aria-label={APP_TEXT.mismatchAnalysis}>
          <h3>{APP_TEXT.mismatchAnalysis}</h3>
          <div className="requirements-report">
            <div>
              <strong>Required skills</strong>
              <p><b>Matched:</b> {props.requirements.skills.matched.join(', ') || 'None detected'}</p>
              <p><b>Missing:</b> {props.requirements.skills.missing.join(', ') || 'None detected'}</p>
            </div>
            {props.requirements.experience.stated && (
              <div>
                <strong>Experience</strong>
                <p>JD requires {props.requirements.experience.requiredYears}+ years; resume indicates {props.requirements.experience.resumeYears || 'no stated'} years.</p>
                <p>{props.requirements.experience.matched ? 'Match' : 'Not matched'}</p>
              </div>
            )}
          </div>
          <div className="gap-grid">
            <div>
              <span>{APP_TEXT.frameworkMismatch}</span>
              {props.frameworkMismatch.length
                ? <p>{APP_TEXT.frameworkFound} <b>{props.frameworkMismatch.join(', ')}</b></p>
                : <p>{APP_TEXT.frameworkNone}</p>}
            </div>
            <div>
              <span>{APP_TEXT.skillMismatch}</span>
              {props.skillGaps.length
                ? <p>{APP_TEXT.skillGapsFound} <b>{props.skillGaps.join(', ')}</b></p>
                : <p>{APP_TEXT.skillGapsNone}</p>}
            </div>
          </div>
        </section>
      )}
      {props.ready && (
        <div className="ats-preview ats-dashboard">
          <AtsGauge score={props.liveAtsScore} label={APP_TEXT.atsEstimate} />
          <div className="skill-chart">
            <div className="chart-heading">
              <div><span>{APP_TEXT.requiredSkillCoverage}</span><strong>{props.skillCoverage}%</strong></div>
              <small>{props.matchedSkillCount} {APP_TEXT.matched} · {props.missingSkillCount} {APP_TEXT.missing}</small>
            </div>
            <div className="coverage-chart">
              <div className="coverage-bar matched" style={{ width: `${props.skillCoverage}%` }}><span>{APP_TEXT.matched}</span></div>
              {props.skillCoverage < APP_CONFIG.percentageMaximum && <div className="coverage-bar missing" style={{ width: `${APP_CONFIG.percentageMaximum - props.skillCoverage}%` }}><span>{APP_TEXT.missing}</span></div>}
            </div>
            <div className="chart-legend">
              <span><i className="legend-matched" />{APP_TEXT.matched} ({props.matchedSkillCount})</span>
              <span><i className="legend-missing" />{APP_TEXT.missing} ({props.missingSkillCount})</span>
            </div>
          </div>
          <small className="ats-disclaimer">{APP_TEXT.atsDisclaimer}</small>
        </div>
      )}
      {props.ready && (
        <section className="suggestions-panel">
          <div className="suggestions-heading">
            <div>
              <span>AI review</span>
              <h3>Suggested resume changes</h3>
            </div>
            <button className="suggest-button" type="button" disabled={props.isSuggesting} onClick={props.onSuggest}>
              {props.isSuggesting ? 'Analyzing…' : 'Suggest changes'}
            </button>
          </div>
          {props.modelStatus && <p className="suggestion-status">{props.modelStatus}</p>}
          {props.suggestionError && <p className="suggestion-error">{props.suggestionError}</p>}
          {props.profileSummary && (
            <div className="profile-summary">
              <strong>AI profile summary</strong>
              <p>{props.profileSummary}</p>
            </div>
          )}
          {!props.suggestionError && props.suggestions.length === 0 && !props.isSuggesting && <p className="suggestion-empty">No suggestions returned. Check the AI provider/model configuration or try again.</p>}
          {props.suggestions.length > 0 && (
            <div className="suggestion-list">
              {props.suggestions.map((item, index) => (
                <article className="suggestion-card" key={`${item.section}-${index}`}>
                  <div className="suggestion-meta">
                    <span>{item.section}</span>
                    <b>{item.type}</b>
                  </div>
                  {item.current && <p><b>Current:</b> {item.current}</p>}
                  <p><b>Suggestion:</b> {item.suggestion}</p>
                  <small>{item.rationale}</small>
                  {!item.supported && <em>Not supported by the resume</em>}
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </section>
  )
}
