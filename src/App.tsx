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

function atsScore(resume: string, jd: string) {
  const jdSkills = mentionedSkills(requiredJdText(jd))
  if (!jdSkills.length) return 0
  const resumeSkills = mentionedSkills(resume)
  const matched = jdSkills.filter((skill) => resumeSkills.includes(skill)).length
  return Math.round((matched / jdSkills.length) * 100)
}

const CAREER_FAMILIES = {
  frontend: ['frontend', 'front-end', 'react', 'vue', 'angular', 'javascript', 'typescript', 'html', 'css', 'tailwind', 'ui'],
  backend: ['backend', 'back-end', 'node', 'nodejs', 'python', 'java', 'go', 'golang', 'api', 'apis', 'sql', 'postgres', 'database', 'microservices', 'spring', 'django', 'fastapi'],
  data: ['data scientist', 'machine learning', 'python', 'pandas', 'sql', 'statistics', 'tensorflow', 'pytorch', 'analytics'],
  devops: ['devops', 'sre', 'kubernetes', 'docker', 'terraform', 'ci/cd', 'aws', 'azure', 'linux', 'jenkins'],
}

const TECH_SKILLS: Record<string, string[]> = {
  'React': ['react', 'reactjs', 'react.js'],
  'Vue': ['vue', 'vue.js'],
  'Angular': ['angular'],
  'Svelte': ['svelte'],
  'Next.js': ['next.js', 'nextjs'],
  'HTML': ['html', 'html5'],
  'CSS': ['css', 'css3'],
  'Tailwind CSS': ['tailwind', 'tailwindcss'],
  'JavaScript': ['javascript'],
  'TypeScript': ['typescript'],
  'Node.js': ['node.js', 'nodejs', 'node'],
  'Express': ['express', 'express.js'],
  'NestJS': ['nestjs'],
  'Java': ['java'],
  'Spring': ['spring', 'spring boot'],
  'Python': ['python'],
  'Django': ['django'],
  'Flask': ['flask'],
  'FastAPI': ['fastapi'],
  '.NET': ['.net'],
  'Go': ['golang', 'go'],
  'PostgreSQL': ['postgresql', 'postgres'],
  'MySQL': ['mysql'],
  'MongoDB': ['mongodb'],
  'Redis': ['redis'],
  'Docker': ['docker'],
  'Kubernetes': ['kubernetes', 'k8s'],
  'Terraform': ['terraform'],
  'AWS': ['aws', 'amazon web services'],
  'Azure': ['azure'],
  'GCP': ['gcp', 'google cloud'],
  'CI/CD': ['ci/cd', 'continuous integration', 'continuous deployment'],
  'REST APIs': ['rest api', 'rest apis', 'restful api'],
  'GraphQL': ['graphql'],
  'Microservices': ['microservices'],
  'Git': ['git'],
  'Linux': ['linux'],
  'SQL': ['sql'],
  'Mobile Development': ['mobile', 'mobile development'],
  'React Native': ['react native'],
  'Flutter': ['flutter'],
  'Android': ['android'],
  'iOS': ['ios', 'iphone', 'ipad'],
  'Ruby': ['ruby'],
  'Ruby on Rails': ['ruby on rails', 'rails'],
  'PHP': ['php'],
  'Laravel': ['laravel'],
  'C': ['c', 'c programming'],
  'C++': ['c++', 'cpp'],
  'C#': ['c#', 'csharp'],
  'Rust': ['rust'],
  'Scala': ['scala'],
  'Kotlin': ['kotlin'],
  'Elixir': ['elixir'],
  'Oracle': ['oracle', 'oracle database'],
  'SQL Server': ['sql server', 'mssql'],
  'MariaDB': ['mariadb'],
  'SQLite': ['sqlite'],
  'Cassandra': ['cassandra'],
  'DynamoDB': ['dynamodb'],
  'Elasticsearch': ['elasticsearch', 'elastic search'],
  'Apache Kafka': ['kafka', 'apache kafka'],
  'RabbitMQ': ['rabbitmq'],
  'gRPC': ['grpc'],
  'SOAP': ['soap'],
  'WebSockets': ['websockets', 'web sockets'],
  'OAuth': ['oauth', 'oauth2'],
  'OpenID Connect': ['openid', 'openid connect'],
  'JWT': ['jwt', 'json web token'],
  'System Design': ['system design'],
  'API Design': ['api design'],
  'Distributed Systems': ['distributed systems'],
  'Data Structures': ['data structures'],
  'Algorithms': ['algorithms'],
  'Concurrency': ['concurrency'],
  'Caching': ['caching', 'cache'],
  'Message Queues': ['message queues', 'message queue'],

  'Machine Learning': ['machine learning'],
  'Deep Learning': ['deep learning'],
  'Artificial Intelligence': ['artificial intelligence', 'ai'],
  'Natural Language Processing': ['natural language processing', 'nlp'],
  'Computer Vision': ['computer vision'],
  'Generative AI': ['generative ai', 'genai'],
  'LLMs': ['llms', 'large language models', 'large language model'],
  'Prompt Engineering': ['prompt engineering'],
  'RAG': ['retrieval augmented generation', 'rag'],
  'Fine-tuning': ['fine-tuning', 'fine tuning'],
  'Model Evaluation': ['model evaluation'],
  'TensorFlow': ['tensorflow'],
  'PyTorch': ['pytorch'],
  'Keras': ['keras'],
  'Scikit-learn': ['scikit-learn', 'sklearn'],
  'Pandas': ['pandas'],
  'NumPy': ['numpy'],
  'Jupyter': ['jupyter'],
  'Hugging Face': ['hugging face', 'huggingface'],
  'LangChain': ['langchain'],
  'LlamaIndex': ['llamaindex'],
  'Vector Databases': ['vector database', 'vector databases', 'pinecone', 'weaviate', 'qdrant', 'milvus'],
  'MLOps': ['mlops'],
  'Model Serving': ['model serving'],
  'MLflow': ['mlflow'],
  'Feature Engineering': ['feature engineering'],
  'Data Science': ['data science'],
  'Statistics': ['statistics'],
  'A/B Testing': ['a/b testing', 'ab testing'],

  'Ansible': ['ansible'],
  'Chef': ['chef'],
  'Puppet': ['puppet'],
  'Jenkins': ['jenkins'],
  'GitHub Actions': ['github actions'],
  'GitLab CI': ['gitlab ci'],
  'CircleCI': ['circleci'],
  'Helm': ['helm'],
  'Argo CD': ['argo cd', 'argocd'],
  'Istio': ['istio'],
  'Prometheus': ['prometheus'],
  'Grafana': ['grafana'],
  'Datadog': ['datadog'],
  'Splunk': ['splunk'],
  'ELK Stack': ['elk stack', 'elasticsearch logstash kibana'],
  'Site Reliability Engineering': ['site reliability', 'sre'],
  'CloudFormation': ['cloudformation'],
  'Serverless': ['serverless'],
  'Cloud Networking': ['cloud networking', 'vpc'],
  'Observability': ['observability'],
  'Incident Management': ['incident management'],

  'Cybersecurity': ['cybersecurity', 'cyber security'],
  'Application Security': ['application security', 'appsec'],
  'Network Security': ['network security'],
  'Identity and Access Management': ['identity and access management', 'iam'],
  'Penetration Testing': ['penetration testing', 'pentesting'],
  'SOC': ['soc', 'security operations center'],
  'SIEM': ['siem'],
  'OWASP': ['owasp'],
  'SAML': ['saml'],

  'Project Management': ['project management', 'project manager'],
  'Program Management': ['program management', 'program manager'],
  'Agile': ['agile'],
  'Scrum': ['scrum'],
  'Kanban': ['kanban'],
  'SAFe': ['safe', 'scaled agile'],
  'Jira': ['jira'],
  'Confluence': ['confluence'],
  'Asana': ['asana'],
  'Monday.com': ['monday.com', 'monday'],
  'Roadmapping': ['roadmapping', 'roadmap'],
  'Stakeholder Management': ['stakeholder management'],
  'Risk Management': ['risk management'],
  'Budget Management': ['budget management'],
  'Resource Planning': ['resource planning'],
  'Sprint Planning': ['sprint planning'],
  'Change Management': ['change management'],
  'Product Management': ['product management', 'product manager'],
  'User Stories': ['user stories', 'user story'],
  'Acceptance Criteria': ['acceptance criteria'],
  'Release Management': ['release management'],
  'Requirements Gathering': ['requirements gathering'],

  'Payroll': ['payroll'],
  'Payroll Processing': ['payroll processing'],
  'Payroll Tax': ['payroll tax', 'payroll taxes'],
  'Payroll Compliance': ['payroll compliance'],
  'Direct Deposit': ['direct deposit'],
  'Garnishments': ['garnishments', 'wage garnishment'],
  'Year-end Reporting': ['year-end reporting', 'w-2', 'w2', '1099'],
  'General Ledger': ['general ledger'],
  'Accounts Payable': ['accounts payable'],
  'Accounts Receivable': ['accounts receivable'],
  'Benefits Administration': ['benefits administration'],
  'HRIS': ['hris'],
  'ADP': ['adp'],
  'Workday': ['workday'],
  'SAP SuccessFactors': ['success factors', 'successfactors'],
  'UKG': ['ukg', 'ultimate kronos'],
  'Paychex': ['paychex'],
  'Oracle HCM': ['oracle hcm'],
  'BambooHR': ['bamboohr'],
  'Time and Attendance': ['time and attendance', 'timekeeping'],
  'Multi-state Payroll': ['multi-state payroll', 'multistate payroll'],

  'Tableau': ['tableau'],
  'Power BI': ['power bi'],
  'Looker': ['looker'],
  'Excel': ['excel', 'microsoft excel'],
  'Google Sheets': ['google sheets'],
  'Snowflake': ['snowflake'],
  'BigQuery': ['bigquery'],
  'Databricks': ['databricks'],
  'Apache Spark': ['apache spark', 'spark'],
  'Airflow': ['airflow', 'apache airflow'],
  'dbt': ['dbt'],
  'ETL': ['etl'],
  'Data Warehousing': ['data warehouse', 'data warehousing'],
  'Data Modeling': ['data modeling'],
  'Data Governance': ['data governance'],
  'Salesforce': ['salesforce'],
  'SAP': ['sap'],

  'QA': ['quality assurance', 'qa'],
  'Test Automation': ['test automation'],
  'Selenium': ['selenium'],
  'Playwright': ['playwright'],
  'Cypress': ['cypress'],
  'JUnit': ['junit'],
  'Postman': ['postman'],
  'JMeter': ['jmeter'],
  'Unit Testing': ['unit testing'],
  'Integration Testing': ['integration testing'],
  'Accessibility': ['accessibility', 'wcag'],
}

function containsTerm(text: string, term: string) {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`(^|[^a-z0-9])${escaped}(?=$|[^a-z0-9])`, 'i').test(text)
}

function mentionedSkills(text: string) {
  const lower = text.toLowerCase()
  return Object.entries(TECH_SKILLS)
    .filter(([, aliases]) => aliases.some((alias) => containsTerm(lower, alias)))
    .map(([skill]) => skill)
}

function requiredJdText(jd: string) {
  const text = jd.replace(/\r/g, '')
  const optionalMatch =
    /^\s*(?:nice to have|preferred|optional|bonus|perks|benefits|what we offer|compensation)\b.*$/im.exec(text)
  const requiredEnd = optionalMatch?.index ?? text.length

  const explicitRequired =
    /(?:required skills?|minimum qualifications?|required qualifications?|what will you need\?)\s*:?/i.exec(text.slice(0, requiredEnd))
  if (explicitRequired?.index !== undefined) {
    const start = explicitRequired.index + explicitRequired[0].length
    return text.slice(start, requiredEnd)
  }

  return text.slice(0, requiredEnd)
}

function mismatchDetails(resume: string, jd: string) {
  const resumeTech = mentionedSkills(resume)
  const jdTech = mentionedSkills(requiredJdText(jd))
  return {
    resumeOnly: resumeTech.filter((term) => !jdTech.includes(term)),
    jdOnly: jdTech.filter((term) => !resumeTech.includes(term)),
  }
}

function careerDirection(text: string) {
  const lower = text.toLowerCase()
  const explicitFrontend =
    lower.includes('ui engineer') ||
    lower.includes('front-end engineer') ||
    lower.includes('frontend engineer') ||
    lower.includes('ui development') ||
    lower.includes('rich ui') ||
    lower.includes('ui components')
  if (explicitFrontend) {
    return [
      { name: 'frontend', score: 100 },
      { name: 'backend', score: 0 },
      { name: 'data', score: 0 },
      { name: 'devops', score: 0 },
    ]
  }
  const lowerPadded = ` ${lower} `
  const scores = Object.entries(CAREER_FAMILIES).map(([name, terms]) => ({
    name,
    score: terms.reduce((total, term) => total + (lowerPadded.includes(` ${term} `) || lower.includes(term) ? 1 : 0), 0),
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
  const resumeSkills = mentionedSkills(resume)
  const jdSkills = mentionedSkills(requiredJdText(jd))
  const matched = jdSkills.filter((skill) => resumeSkills.includes(skill))
  const missing = jdSkills.filter((skill) => !resumeSkills.includes(skill))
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

function normalizeAiResult(
  value: Partial<TailoringResult>,
  resume: string,
  jd: string,
): TailoringResult {
  const resumeSkills = mentionedSkills(resume)
  const jdSkills = mentionedSkills(requiredJdText(jd))
  return {
    tailoredResume: typeof value.tailoredResume === 'string' ? value.tailoredResume : resume,
    changes: Array.isArray(value.changes) ? value.changes.filter((item): item is string => typeof item === 'string') : [],
    matchedSkills: jdSkills.filter((skill) => resumeSkills.includes(skill)),
    missingSkills: jdSkills.filter((skill) => !resumeSkills.includes(skill)),
    source: 'ai',
  }
}

function AtsGauge({ score, label }: { score: number; label: string }) {
  const radius = 48
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (Math.min(100, Math.max(0, score)) / 100) * circumference
  const color = score >= 75 ? '#22a06b' : score >= 50 ? '#f5a524' : '#d64545'

  return (
    <div className="ats-gauge">
      <svg viewBox="0 0 120 120" role="img" aria-label={`${label}: ${score}%`}>
        <circle className="ats-gauge-track" cx="60" cy="60" r={radius} />
        <circle
          className="ats-gauge-value"
          cx="60"
          cy="60"
          r={radius}
          style={{
            stroke: color,
            strokeDasharray: circumference,
            strokeDashoffset: offset,
          }}
        />
      </svg>
      <div className="ats-gauge-label">
        <strong>{score}%</strong>
        <span>{label}</span>
      </div>
    </div>
  )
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
  const resumeSkills = mentionedSkills(resume)
  const jdSkills = mentionedSkills(requiredJdText(jd))
  const skillGaps = jdSkills.filter((skill) => !resumeSkills.includes(skill))
  const matchedSkills = jdSkills.filter((skill) => resumeSkills.includes(skill))
  const skillCoverage = jdSkills.length
    ? Math.round((matchedSkills.length / jdSkills.length) * 100)
    : 0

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
      setResult(normalizeAiResult(await response.json(), resume, jd))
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
                    ? <p>Required JD technical skills not found in resume: <b>{skillGaps.join(', ')}</b></p>
                    : <p>No required skill gap detected</p>}
                </div>
              </div>
            </section>
          )}
          {ready && (
            <div className="ats-preview ats-dashboard">
              <AtsGauge score={liveAtsScore} label="Estimated match" />
              <div className="skill-chart">
                <div className="chart-heading">
                  <div>
                    <span>Required technical skill coverage</span>
                    <strong>{skillCoverage}%</strong>
                  </div>
                  <small>{matchedSkills.length} matched · {skillGaps.length} missing</small>
                </div>
                <div className="coverage-chart">
                  <div className="coverage-bar matched" style={{ width: `${skillCoverage}%` }}>
                    <span>Matched</span>
                  </div>
                  {skillCoverage < 100 && (
                    <div className="coverage-bar missing" style={{ width: `${100 - skillCoverage}%` }}>
                      <span>Missing</span>
                    </div>
                  )}
                </div>
                <div className="chart-legend">
                  <span><i className="legend-matched" />Matched ({matchedSkills.length})</span>
                  <span><i className="legend-missing" />Missing ({skillGaps.length})</span>
                </div>
              </div>
              <small className="ats-disclaimer">Keyword overlap estimate · not a proprietary ATS score</small>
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
            <div className="ats-result ats-dashboard result-dashboard">
              <AtsGauge score={tailoredAtsScore ?? 0} label="Tailored match" />
              <AtsGauge score={liveAtsScore} label="Original match" />
              <div className="score-summary">
                <span>Change after tailoring</span>
                <strong className={(tailoredAtsScore ?? 0) >= liveAtsScore ? 'positive' : 'neutral'}>
                  {(tailoredAtsScore ?? 0) >= liveAtsScore ? '+' : ''}{(tailoredAtsScore ?? 0) - liveAtsScore} pts
                </strong>
                <small>Keyword overlap estimate · not a proprietary ATS score</small>
              </div>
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
              <h4>Required JD technical skills not found</h4>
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
