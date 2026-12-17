import { buildWebsiteRule } from './rule-tools'

export interface RuleImportOptions {
  policy: string
  matchSubdomains: boolean
}

export interface RuleImportResult {
  rules: string[]
  errors: string[]
  totalRows: number
  duplicateCount: number
}

interface HeaderColumns {
  target: number
  policy: number
  type: number
  rule: number
}

const RULE_TYPE_RE = /^[A-Z][A-Z0-9-]*$/
const TARGET_HEADER_RE =
  /^(?:domain|domains|host|hosts|url|urls|website|websites|site|sites|address|域名|网站|网址|地址)$/i
const POLICY_HEADER_RE =
  /^(?:policy|proxy|proxies|group|outbound|策略|代理|代理策略|代理组|分组|节点)$/i
const TYPE_HEADER_RE = /^(?:type|rule-?type|规则类型|类型)$/i
const RULE_HEADER_RE = /^(?:rule|rules|规则|规则列表)$/i

const emptyHeader = (): HeaderColumns => ({
  target: -1,
  policy: -1,
  type: -1,
  rule: -1,
})

const detectHeader = (cells: string[]): HeaderColumns | null => {
  if (
    cells.length >= 3 &&
    cells[0] === cells[0].toUpperCase() &&
    RULE_TYPE_RE.test(cells[0])
  ) {
    return null
  }
  const header = emptyHeader()
  let found = false

  cells.forEach((cell, index) => {
    if (TARGET_HEADER_RE.test(cell)) {
      header.target = index
      found = true
    } else if (POLICY_HEADER_RE.test(cell)) {
      header.policy = index
      found = true
    } else if (TYPE_HEADER_RE.test(cell)) {
      header.type = index
      found = true
    } else if (RULE_HEADER_RE.test(cell)) {
      header.rule = index
      found = true
    }
  })

  return found ? header : null
}

export const isValidImportedRule = (input: string): boolean => {
  const rule = input.trim()
  if (!rule || /[\r\n]/.test(rule)) return false

  const parts = rule.split(',')
  const type = parts[0].trim()
  if (!RULE_TYPE_RE.test(type)) return false
  if (type === 'MATCH') {
    return parts.length === 2 && parts[1].trim().length > 0
  }
  if (parts.length < 3) return false
  return parts.every((part) => part.trim().length > 0)
}

const addRule = (
  result: RuleImportResult,
  seen: Set<string>,
  rawRule: string,
  rowNumber: number,
) => {
  const rule = rawRule.trim()
  if (!isValidImportedRule(rule)) {
    result.errors.push(
      `Row ${rowNumber}: "${rule.slice(0, 80)}" is not a valid domain, URL, IP, CIDR, or Clash rule`,
    )
    return
  }
  if (seen.has(rule)) {
    result.duplicateCount += 1
    return
  }
  seen.add(rule)
  result.rules.push(rule)
}

export const importRulesFromRows = (
  rows: unknown[][],
  options: RuleImportOptions,
): RuleImportResult => {
  const result: RuleImportResult = {
    rules: [],
    errors: [],
    totalRows: 0,
    duplicateCount: 0,
  }
  const seen = new Set<string>()
  let header: HeaderColumns | null = null
  let headerChecked = false

  rows.forEach((rawRow, index) => {
    const rowNumber = index + 1
    const cells = (Array.isArray(rawRow) ? rawRow : [rawRow]).map((cell) =>
      String(cell ?? '').trim(),
    )
    const nonEmpty = cells.filter(Boolean)
    if (!nonEmpty.length || nonEmpty[0].startsWith('#')) return

    if (!headerChecked) {
      headerChecked = true
      header = detectHeader(cells)
      if (header) return
    }

    result.totalRows += 1
    let fullRule: string | null = null

    if (nonEmpty.length === 1 && nonEmpty[0].includes(',')) {
      fullRule = nonEmpty[0]
    } else if (nonEmpty.length >= 3 && RULE_TYPE_RE.test(nonEmpty[0])) {
      fullRule = nonEmpty.join(',')
    } else if (header && header.type >= 0) {
      const ruleType = cells[header.type]?.trim() ?? ''
      const target =
        cells[header.target >= 0 ? header.target : 1]?.trim() ?? ''
      const policy =
        (header.policy >= 0 ? cells[header.policy]?.trim() : '') ||
        options.policy
      if (ruleType && RULE_TYPE_RE.test(ruleType)) {
        fullRule =
          ruleType === 'MATCH'
            ? `MATCH,${policy}`
            : `${ruleType},${target},${policy}`
      }
    }

    if (fullRule) {
      addRule(result, seen, fullRule, rowNumber)
      return
    }

    let target: string | undefined
    let policy = options.policy
    if (header) {
      if (header.rule >= 0) {
        const rawRule = cells[header.rule]
        if (rawRule?.includes(',')) {
          fullRule = rawRule
        } else {
          target = rawRule
        }
      } else if (header.target >= 0) {
        target = cells[header.target]
      }
      if (header.policy >= 0 && cells[header.policy]) {
        policy = cells[header.policy]
      }
    } else {
      target = nonEmpty[0]
      if (nonEmpty.length >= 2) policy = nonEmpty[1]
    }

    const rule = fullRule
      ? fullRule
      : target
      ? buildWebsiteRule(target, policy, options.matchSubdomains)
      : null
    if (!rule) {
      result.errors.push(
        `Row ${rowNumber}: "${(target ?? '').slice(0, 80)}" is not a valid domain, URL, IP, CIDR, or Clash rule`,
      )
      return
    }
    addRule(result, seen, rule, rowNumber)
  })

  return result
}

const parseDelimitedRows = (text: string, delimiter: string): string[][] => {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    if (quoted) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          field += '"'
          index += 1
        } else {
          quoted = false
        }
      } else {
        field += char
      }
      continue
    }

    if (char === '"' && field.length === 0) {
      quoted = true
    } else if (char === delimiter) {
      row.push(field)
      field = ''
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[index + 1] === '\n') index += 1
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else {
      field += char
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field)
    rows.push(row)
  }
  return rows
}

const parseLineRows = (text: string): string[][] =>
  text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((line) => (line.includes('\t') ? line.split('\t') : [line]))

export type RuleTextFormat = 'csv' | 'tsv' | 'lines'

export const parseRuleText = (
  text: string,
  options: RuleImportOptions,
  format: RuleTextFormat,
): RuleImportResult => {
  const rows =
    format === 'lines'
      ? parseLineRows(text)
      : parseDelimitedRows(text, format === 'tsv' ? '\t' : ',')
  return importRulesFromRows(rows, options)
}
