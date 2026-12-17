import isIP from 'validator/es/lib/isIP'

import { isValidIpCidr, normalizeHost } from './network'

export interface WebsiteTarget {
  host: string
  kind: 'domain' | 'ipv4' | 'ipv6' | 'cidr'
  cidr?: string
  forceSuffix?: boolean
}

const hasUnsafeRuleChars = (value: string) => /[\r\n,]/.test(value)

const parseAuthority = (authority: string): string | null => {
  const value = authority.trim()
  if (!value) return null

  if (value.startsWith('[')) {
    const end = value.indexOf(']')
    if (end < 0) return null
    const rest = value.slice(end + 1)
    return !rest || /^:\d+$/.test(rest) ? value.slice(1, end) : null
  }

  const firstColon = value.indexOf(':')
  if (firstColon < 0) return value
  if (firstColon !== value.lastIndexOf(':')) return value

  const host = value.slice(0, firstColon)
  const port = value.slice(firstColon + 1)
  return host && /^\d*$/.test(port) ? host : null
}

export const parseWebsiteTarget = (input: string): WebsiteTarget | null => {
  let value = input.trim()
  if (!value) return null

  const hasScheme = /^[a-z][a-z\d+.-]*:\/\//i.test(value)
  if (!hasScheme && value.includes('/') && isValidIpCidr(value)) {
    const address = value.slice(0, value.lastIndexOf('/'))
    if (isIP(address, 4) || isIP(address, 6)) {
      return {
        host: address,
        kind: 'cidr',
        cidr: value.toLowerCase(),
      }
    }
  }

  let forceSuffix = false
  let rawHost: string | null
  if (hasScheme) {
    let url: URL
    try {
      url = new URL(value)
    } catch {
      return null
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    rawHost = url.hostname
  } else {
    const slash = value.indexOf('/')
    if (slash >= 0) value = value.slice(0, slash)
    if (value.startsWith('*.')) {
      forceSuffix = true
      value = value.slice(2)
    }
    rawHost = parseAuthority(value)
  }

  if (!rawHost) return null
  const host = rawHost
    .replace(/^\[|\]$/g, '')
    .replace(/\.$/, '')
    .toLowerCase()
  if (!host) return null

  if (isIP(host, 4)) return { host, kind: 'ipv4', forceSuffix }
  if (isIP(host, 6)) return { host, kind: 'ipv6', forceSuffix }

  const normalized = normalizeHost(host)
  return normalized
    ? { host: normalized.toLowerCase(), kind: 'domain', forceSuffix }
    : null
}

export const buildWebsiteRule = (
  input: string,
  policy: string,
  matchSubdomains: boolean,
): string | null => {
  const target = parseWebsiteTarget(input)
  const cleanPolicy = policy.trim()
  if (!target || !cleanPolicy || hasUnsafeRuleChars(cleanPolicy)) return null

  if (target.kind === 'cidr') {
    const type = isIP(target.host, 6) ? 'IP-CIDR6' : 'IP-CIDR'
    return `${type},${target.cidr},${cleanPolicy},no-resolve`
  }
  if (target.kind === 'ipv4') {
    return `IP-CIDR,${target.host}/32,${cleanPolicy},no-resolve`
  }
  if (target.kind === 'ipv6') {
    return `IP-CIDR6,${target.host}/128,${cleanPolicy},no-resolve`
  }
  const type =
    matchSubdomains || target.forceSuffix ? 'DOMAIN-SUFFIX' : 'DOMAIN'
  return `${type},${target.host},${cleanPolicy}`
}

export const buildProcessRule = (
  name: string,
  path: string | null | undefined,
  policy: string,
  usePath: boolean,
): string | null => {
  const cleanPolicy = policy.trim()
  const value = (usePath ? path : name)?.trim()
  if (
    !cleanPolicy ||
    !value ||
    hasUnsafeRuleChars(cleanPolicy) ||
    hasUnsafeRuleChars(value)
  ) {
    return null
  }
  return `${usePath ? 'PROCESS-PATH' : 'PROCESS-NAME'},${value},${cleanPolicy}`
}

export const isValidRuleDraft = (input: string): boolean => {
  const rule = input.trim()
  if (!rule || /[\r\n]/.test(rule)) return false
  const comma = rule.indexOf(',')
  if (comma <= 0) return false
  const type = rule.slice(0, comma).trim()
  return (
    /^[A-Z][A-Z0-9-]*$/.test(type) && rule.slice(comma + 1).trim().length > 0
  )
}

export const replaceRuleInList = (
  list: string[],
  oldRule: string,
  newRule: string,
): string[] => {
  if (!list.includes(oldRule) || oldRule === newRule) return list
  const next = list.map((rule) => (rule === oldRule ? newRule : rule))
  return next.filter((rule, index) => next.indexOf(rule) === index)
}
