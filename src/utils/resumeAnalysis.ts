import { TECH_SKILLS } from '../constants/techSkills'

function containsTerm(text: string, term: string) {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`(^|[^a-z0-9])${escaped}(?=$|[^a-z0-9])`, 'i').test(text)
}

export function mentionedSkills(text: string) {
  const lower = text.toLowerCase()
  return Object.entries(TECH_SKILLS)
    .filter(([, aliases]) => aliases.some((alias) => containsTerm(lower, alias)))
    .map(([skill]) => skill)
}

function sectionText(text: string, headings: string[]) {
  const lower = text.toLowerCase()
  let start = -1
  for (const heading of headings) {
    const index = lower.indexOf(heading)
    if (index >= 0 && (start < 0 || index < start)) start = index
  }
  if (start < 0) return ''
  const rest = text.slice(start)
  const nextHeading = rest.slice(headings.reduce((best, heading) => Math.max(best, heading.length), 0)).search(/\n[A-Za-z][A-Za-z /&-]{2,30}\n/)
  return nextHeading >= 0 ? rest.slice(0, nextHeading + headings.reduce((best, heading) => Math.max(best, heading.length), 0)) : rest
}

export function extractProfileSections(text: string) {
  const normalized = text.replace(/\r/g, '').replace(/[ \t]+\n/g, '\n')
  const summary = sectionText(normalized, ['professional summary', 'summary', 'profile', 'objective'])
  const experience = sectionText(normalized, ['professional experience', 'work experience', 'experience', 'employment'])
  const skillsText = sectionText(normalized, ['technical skills', 'skills', 'core competencies', 'competencies'])
  const detectedSkills = mentionedSkills(`${summary}\n${experience}\n${skillsText}`)

  return {
    summary: summary || normalized.slice(0, 700),
    experience: experience || '',
    skills: detectedSkills,
    displayText: [
      'PROFILE SUMMARY',
      summary || 'Not detected',
      '',
      'SKILLS',
      detectedSkills.join(', ') || 'Not detected',
      '',
      'EXPERIENCE',
      experience || 'Not detected',
    ].join('\n'),
  }
}

export function requiredJdText(jd: string) {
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

export function mismatchDetails(resume: string, jd: string) {
  const resumeTech = mentionedSkills(resume)
  const jdTech = mentionedSkills(requiredJdText(jd))
  return {
    resumeOnly: resumeTech.filter((term) => !jdTech.includes(term)),
    jdOnly: jdTech.filter((term) => !resumeTech.includes(term)),
  }
}

function requiredYears(text: string) {
  const matches = [...text.matchAll(/(\d+)\s*\+\s*(?:years?|yrs)\b|\b(\d+)\s*(?:years?|yrs)\b/gi)]
  const values = matches.flatMap((match) => [match[1], match[2]])
    .filter((value): value is string => Boolean(value))
    .map(Number)
  return values.length ? Math.max(...values) : 0
}

function resumeYears(text: string) {
  const explicitMatches = [...text.matchAll(/(\d+)\s*\+\s*(?:years?|yrs)\b|\b(\d+)\s*(?:years?|yrs)\b/gi)]
  const explicitValues = explicitMatches.flatMap((match) => [match[1], match[2]])
    .filter((value): value is string => Boolean(value))
    .map(Number)
  if (explicitValues.length) return Math.max(...explicitValues)

  const currentYear = new Date().getFullYear()
  const years = [...text.matchAll(/\b(19\d{2}|20\d{2})\s*(?:-|–|—|to)\s*(?:(19\d{2}|20\d{2})|present|current)\b/gi)]
    .map((match) => {
      const start = Number(match[1])
      const end = match[2] ? Number(match[2]) : currentYear
      return end >= start ? end - start : 0
    })
    .filter((yearsValue) => yearsValue > 0)
  return years.length ? Math.max(...years) : 0
}

export type RequirementsComparison = {
  skills: { matched: string[]; missing: string[] }
  experience: { requiredYears: number; resumeYears: number; matched: boolean; stated: boolean }
  matchPercent: number
}

export function compareRequiredRequirements(resume: string, jd: string): RequirementsComparison {
  const requiredText = requiredJdText(jd)
  const requiredSkills = mentionedSkills(requiredText)
  const resumeSkills = mentionedSkills(resume)
  const skillMatched = requiredSkills.filter((skill) => resumeSkills.includes(skill))
  const skillMissing = requiredSkills.filter((skill) => !resumeSkills.includes(skill))

  const requiredExperience = requiredYears(requiredText)
  const resumeExperience = resumeYears(resume)
  const experienceMatched = requiredExperience > 0 ? resumeExperience >= requiredExperience : false

  const categories: number[] = []
  if (requiredSkills.length) categories.push(requiredSkills.length ? (skillMatched.length / requiredSkills.length) : 0)
  if (requiredExperience > 0) categories.push(experienceMatched ? 1 : 0)
  const matchPercent = categories.length
    ? Math.round((categories.reduce((sum, value) => sum + value, 0) / categories.length) * 100)
    : 0

  return {
    skills: { matched: skillMatched, missing: skillMissing },
    experience: {
      requiredYears: requiredExperience,
      resumeYears: resumeExperience,
      matched: experienceMatched,
      stated: requiredExperience > 0,
    },
    matchPercent,
  }
}

export function atsScore(resume: string, jd: string) {
  const requiredSkills = mentionedSkills(requiredJdText(jd))
  if (!requiredSkills.length) return 0
  const resumeSkills = mentionedSkills(resume)
  const matched = requiredSkills.filter((skill) => resumeSkills.includes(skill)).length
  return Math.round((matched / requiredSkills.length) * 100)
}

