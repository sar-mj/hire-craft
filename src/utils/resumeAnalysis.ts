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
  const matches = [...text.matchAll(/(\d+)\s*\+\s*(?:years?|yrs)\b|\b(\d+)\s*(?:years?|yrs)\b/gi)]
  const values = matches.flatMap((match) => [match[1], match[2]])
    .filter((value): value is string => Boolean(value))
    .map(Number)
  return values.length ? Math.max(...values) : 0
}

function educationTerms(text: string) {
  const normalized = text.toLowerCase()
  const terms: Array<[string, string[]]> = [
    ['Bachelor', ['bachelor', "bachelor's", 'b.s.', 'b.a.']],
    ['Master', ['master', "master's", 'm.s.', 'm.a.', 'mba']],
    ['Associate', ['associate degree', 'associates degree']],
    ['Doctorate', ['phd', 'doctorate']],
  ]
  return terms
    .filter(([, aliases]) => aliases.some((alias) => normalized.includes(alias)))
    .map(([name]) => name)
}

export type RequirementsComparison = {
  skills: { matched: string[]; missing: string[] }
  experience: { requiredYears: number; resumeYears: number; matched: boolean; stated: boolean }
  education: { matched: string[]; missing: string[] }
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

  const requiredEducation = educationTerms(requiredText)
  const resumeEducation = educationTerms(resume)
  const educationMatched = requiredEducation.filter((term) => resumeEducation.includes(term))
  const educationMissing = requiredEducation.filter((term) => !resumeEducation.includes(term))

  const categories: number[] = []
  if (requiredSkills.length) categories.push(requiredSkills.length ? (skillMatched.length / requiredSkills.length) : 0)
  if (requiredExperience > 0) categories.push(experienceMatched ? 1 : 0)
  if (requiredEducation.length) categories.push(requiredEducation.length ? (educationMatched.length / requiredEducation.length) : 0)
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
    education: { matched: educationMatched, missing: educationMissing },
    matchPercent,
  }
}

export function atsScore(resume: string, jd: string) {
  return compareRequiredRequirements(resume, jd).matchPercent
}

