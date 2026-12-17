import {
  importRulesFromRows,
  parseRuleText,
  type RuleImportOptions,
  type RuleImportResult,
} from './rule-import'

const decodeRuleFile = (buffer: ArrayBuffer): string => {
  const bytes = new Uint8Array(buffer)
  if (bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder('utf-16le').decode(bytes)
  }
  if (bytes[0] === 0xfe && bytes[1] === 0xff) {
    return new TextDecoder('utf-16be').decode(bytes)
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    try {
      return new TextDecoder('gb18030').decode(bytes)
    } catch {
      return new TextDecoder('utf-8').decode(bytes)
    }
  }
}

export const importRuleFile = async (
  file: File,
  options: RuleImportOptions,
): Promise<RuleImportResult> => {
  const name = file.name.toLowerCase()

  if (name.endsWith('.xlsx')) {
    const { readSheet } = await import('read-excel-file/browser')
    const rows = (await readSheet(file)) as unknown[][]
    return importRulesFromRows(rows, options)
  }

  if (name.endsWith('.xls')) {
    return {
      rules: [],
      errors: [
        'Legacy .xls files are not supported. Save the file as .xlsx, .csv, or .tsv first.',
      ],
      totalRows: 0,
      duplicateCount: 0,
    }
  }

  const text = decodeRuleFile(await file.arrayBuffer())
  const format = name.endsWith('.tsv')
    ? 'tsv'
    : name.endsWith('.csv')
      ? 'csv'
      : 'lines'
  return parseRuleText(text, options, format)
}
