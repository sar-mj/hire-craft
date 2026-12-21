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
          <div className="comparison-chart">
            <div className="comparison-chart-heading">
              <div>
                <span>Skill difference</span>
                <strong>{props.matchedSkillCount} matched · {props.missingSkillCount} missing</strong>
              </div>
              <b>{props.skillCoverage}% coverage</b>
            </div>
            <div className="difference-track" aria-label={`${props.matchedSkillCount} matched skills and ${props.missingSkillCount} missing skills`}>
              {props.matchedSkillCount > 0 && (
                <span
                  className="difference-match"
                  style={{ flexGrow: props.matchedSkillCount }}
                >Matched</span>
              )}
              {props.missingSkillCount > 0 && (
                <span
                  className="difference-missing"
                  style={{ flexGrow: props.missingSkillCount }}
                >Missing</span>
              )}
              {props.matchedSkillCount === 0 && props.missingSkillCount === 0 && <span className="difference-empty">No required skills detected</span>}
            </div>
          </div>
          <div className="requirements-report">
            <div className="skill-checklist">
              <strong>Required skills</strong>
              <div className="skill-checklist-items">
                {props.requirements.skills.matched.map((skill) => (
                  <span className="skill-match" key={`match-${skill}`}><i aria-hidden="true">✓</i>{skill}</span>
                ))}
                {props.requirements.skills.missing.map((skill) => (
                  <span className="skill-missing" key={`missing-${skill}`}><i aria-hidden="true">×</i>{skill}</span>
                ))}
                {!props.requirements.skills.matched.length && !props.requirements.skills.missing.length && <small>No required skills detected</small>}
              </div>
            </div>
            {props.requirements.experience.stated && (
              <div>
                <strong>Experience</strong>
                <p>JD requires {props.requirements.experience.requiredYears}+ years; resume indicates {props.requirements.experience.resumeYears || 'no stated'} years.</p>
                <p className={props.requirements.experience.matched ? 'match-status' : 'not-match'}>{props.requirements.experience.matched ? 'Match' : 'Not matched'}</p>
              </div>
            )}
          </div>
        </section>
      )}
      {props.ready && (
        <div className="ats-preview ats-dashboard">
          <div className="skill-chart">
            <div className="chart-heading">
              <div className="coverage-title">
                <span>{APP_TEXT.requiredSkillCoverage}</span>
                <small>{props.matchedSkillCount} {APP_TEXT.matched} · {props.missingSkillCount} {APP_TEXT.missing}</small>
              </div>
              <div
                className={`coverage-ring ${props.skillCoverage < APP_CONFIG.percentageMaximum ? 'percentage-not-match' : 'percentage-match'}`}
                style={{
                  background: `conic-gradient(${props.skillCoverage < APP_CONFIG.percentageMaximum ? '#ff6e91' : '#73e6b1'} ${props.skillCoverage}%, #34384a 0)`,
                }}
                aria-label={`${props.skillCoverage}% skill coverage`}
              >
                <div><strong>{props.skillCoverage}%</strong><span>coverage</span></div>
              </div>
            </div>
            <div className="skill-coverage-bars" aria-label="Coverage by required skill">
              {[...props.requirements.skills.matched.map((skill) => ({ skill, matched: true })),
                ...props.requirements.skills.missing.map((skill) => ({ skill, matched: false }))].map(({ skill, matched }) => (
                <span className={`skill-coverage-bar ${matched ? 'matched' : 'missing'}`} title={`${skill}: ${matched ? 'matched' : 'missing'}`} key={skill}>
                  <i aria-hidden="true">{matched ? '✓' : '×'}</i>
                  <b>{skill}</b>
                </span>
              ))}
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
            {props.suggestions.length > 0 && (
              <div className="suggestion-counts" aria-label="Suggestion match status">
                <span className="supported-count">{props.suggestions.filter((item) => item.supported).length} matched</span>
                {props.suggestions.some((item) => !item.supported) && (
                  <span className="unsupported-count">{props.suggestions.filter((item) => !item.supported).length} not matched</span>
                )}
              </div>
            )}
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
                <article className={`suggestion-card ${item.supported ? '' : 'suggestion-card-unmatched'}`} key={`${item.section}-${index}`}>
                  <div className="suggestion-meta">
                    <div>
                      <strong>{item.section}</strong>
                      <span>{item.type}</span>
                    </div>
                    <b className={item.supported ? 'match-status' : 'not-match'}>{item.supported ? 'Matched' : 'Not matched'}</b>
                  </div>
                  {item.current && <p className="suggestion-current">{item.current}</p>}
                  <p className="suggestion-rewrite">{item.suggestion}</p>
                  <small>{item.rationale}</small>
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </section>
  )
}
