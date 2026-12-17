import * as yaml from 'js-yaml'
import { describe, expect, it } from 'vitest'

import {
  buildEffectiveRules,
  createRuleExportFileName,
  serializeEffectiveRules,
  serializeRuleSequences,
} from './rule-export'

describe('rule export', () => {
  it('combines prepend, remaining originals, and append in order', () => {
    const rules = buildEffectiveRules(
      [
        'DOMAIN,keep.example,DIRECT',
        'DOMAIN,drop.example,REJECT',
        'MATCH,节点选择',
      ],
      {
        prepend: ['DOMAIN-SUFFIX,github.com,节点选择'],
        append: ['DOMAIN-SUFFIX,example.org,节点选择'],
        delete: ['DOMAIN,drop.example,REJECT', 'MATCH,节点选择'],
      },
    )

    expect(rules).toEqual([
      'DOMAIN-SUFFIX,github.com,节点选择',
      'DOMAIN,keep.example,DIRECT',
      'DOMAIN-SUFFIX,example.org,节点选择',
    ])
  })

  it('serializes one effective rule per line and round-trips a config', () => {
    expect(serializeEffectiveRules(['MATCH,DIRECT'])).toBe('MATCH,DIRECT\n')
    expect(serializeEffectiveRules([])).toBe('')

    const sequences = {
      prepend: ['DOMAIN,example.com,DIRECT'],
      append: [],
      delete: ['DOMAIN,removed.example,DIRECT'],
    }
    expect(serializeRuleSequences(sequences)).toContain(
      "  - 'DOMAIN,example.com,DIRECT'",
    )
    expect(yaml.load(serializeRuleSequences(sequences))).toEqual(sequences)
  })

  it('creates a timestamped export filename', () => {
    expect(createRuleExportFileName('txt', new Date(2026, 11, 17, 9, 5))).toBe(
      'clash-rules-20261217-0905.txt',
    )
    expect(createRuleExportFileName('yaml', new Date(2026, 0, 2, 15, 30))).toBe(
      'clash-rules-20260102-1530.yaml',
    )
  })
})
