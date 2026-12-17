import { describe, expect, it } from 'vitest'

import {
  importRulesFromRows,
  isValidImportedRule,
  parseRuleText,
} from './rule-import'

const options = { policy: '节点选择', matchSubdomains: true }

describe('rule import', () => {
  it('imports a domain table with header and optional policy override', () => {
    const result = parseRuleText(
      '域名,代理策略\nexample.com,\nhttps://www.google.com,\nfacebook.com,其他',
      options,
      'csv',
    )

    expect(result.rules).toEqual([
      'DOMAIN-SUFFIX,example.com,节点选择',
      'DOMAIN-SUFFIX,www.google.com,节点选择',
      'DOMAIN-SUFFIX,facebook.com,其他',
    ])
    expect(result.errors).toEqual([])
    expect(result.totalRows).toBe(3)
  })

  it('keeps full rules, IP ranges, and MATCH rules', () => {
    const rules = [
      'DOMAIN-SUFFIX,example.com,DIRECT',
      'IP-CIDR,10.0.0.0/8,节点选择,no-resolve',
      'MATCH,节点选择',
    ]
    const result = importRulesFromRows(
      rules.map((rule) => [rule]),
      options,
    )

    expect(result.rules).toEqual(rules)
    expect(result.errors).toEqual([])
  })

  it('accepts a full-rule column with a separate policy column', () => {
    const result = parseRuleText(
      '规则,代理策略\nDOMAIN,github.com,其他\nDOMAIN-SUFFIX,example.com,节点选择',
      options,
      'csv',
    )

    expect(result.rules).toEqual([
      'DOMAIN,github.com,其他',
      'DOMAIN-SUFFIX,example.com,节点选择',
    ])
  })

  it('deduplicates identical generated rules and reports invalid rows', () => {
    const result = parseRuleText(
      '域名\nx.com\ny.com\nx.com\nnot a domain\n',
      options,
      'csv',
    )

    expect(result.rules).toEqual([
      'DOMAIN-SUFFIX,x.com,节点选择',
      'DOMAIN-SUFFIX,y.com,节点选择',
    ])
    expect(result.duplicateCount).toBe(1)
    expect(result.errors).toHaveLength(1)
    expect(result.errors[0]).toContain('Row 5')
  })

  it('supports tab separated input and ignores comments', () => {
    const result = parseRuleText(
      '# 网站导入\n域名\t策略\ngoogle.com\t\nx.com\t其他\n',
      options,
      'tsv',
    )

    expect(result.rules).toEqual([
      'DOMAIN-SUFFIX,google.com,节点选择',
      'DOMAIN-SUFFIX,x.com,其他',
    ])
  })

  it('does not treat a full rule row as a header', () => {
    const result = parseRuleText(
      'DOMAIN,example.com,节点选择\nDOMAIN,example.org,节点选择',
      options,
      'csv',
    )

    expect(result.rules).toHaveLength(2)
    expect(result.rules[0]).toBe('DOMAIN,example.com,节点选择')
  })

  it('validates full rules and rejects newlines', () => {
    expect(isValidImportedRule('DOMAIN,example.com,DIRECT')).toBe(true)
    expect(isValidImportedRule('MATCH,DIRECT')).toBe(true)
    expect(isValidImportedRule('DOMAIN,example.com')).toBe(false)
    expect(isValidImportedRule('domain,example.com,DIRECT')).toBe(false)
    expect(isValidImportedRule('DOMAIN,example.com\nDEST,DIRECT')).toBe(false)
  })
})
