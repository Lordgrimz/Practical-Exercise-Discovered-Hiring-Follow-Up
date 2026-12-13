export const VARIABLES = ['{Manager}', '{Applications}', '{Date}'] as const
export type Variable = typeof VARIABLES[number]

// A doubled opening brace keeps a variable in the wording as literal text.
const pattern = /\{\{|\{(?:Manager|Applications|Date)\}/g

export function fillVariables(text: string, values: Record<Variable, string>): string {
  return text.replace(pattern, match => match === '{{' ? '{' : values[match as Variable])
}

export function missingSubjectVariables(subject: string): Variable[] {
  const used = new Set(Array.from(subject.matchAll(pattern), match => match[0]))
  return VARIABLES.filter(variable => !used.has(variable))
}

export const subjectSuffix = ' — {Manager} · {Applications} · {Date}'
export const greetingSuffix = ' {Manager},'

export function escapeVariables(text: string): string {
  return text.replace(/\{/g, '{{')
}
