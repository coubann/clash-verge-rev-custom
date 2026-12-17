import * as yaml from 'js-yaml'

export interface RuleSequences {
  prepend: string[]
  append: string[]
  delete: string[]
}

export const buildEffectiveRules = (
  baseRules: readonly string[],
  sequences: RuleSequences,
): string[] => {
  const deleted = new Set(sequences.delete)
  return [
    ...sequences.prepend,
    ...baseRules.filter((rule) => !deleted.has(rule)),
    ...sequences.append,
  ]
}

export const serializeEffectiveRules = (rules: readonly string[]): string =>
  rules.length ? `${rules.join('\n')}\n` : ''

export const serializeRuleSequences = (sequences: RuleSequences): string =>
  yaml.dump(
    {
      prepend: sequences.prepend,
      append: sequences.append,
      delete: sequences.delete,
    },
    { forceQuotes: true },
  )

export const createRuleExportFileName = (
  extension: 'txt' | 'yaml',
  now = new Date(),
): string => {
  const pad = (value: number) => String(value).padStart(2, '0')
  const stamp = [
    now.getFullYear(),
    pad(now.getMonth() + 1),
    pad(now.getDate()),
    '-',
    pad(now.getHours()),
    pad(now.getMinutes()),
  ].join('')
  return `clash-rules-${stamp}.${extension}`
}
