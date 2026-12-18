// Pure helpers for the security-header gate (unit-tested, no network access).

export function parseCsp(policy) {
  const directives = new Map();
  for (const part of (policy ?? '').split(';')) {
    const tokens = part.trim().split(/\s+/).filter(Boolean);
    if (tokens.length === 0) continue;
    const [name, ...values] = tokens;
    directives.set(name.toLowerCase(), values);
  }
  return directives;
}

function directiveIncludes(csp, directive, token) {
  return (csp.get(directive) ?? []).includes(token);
}

function maxAge(header) {
  const match = /max-age=(\d+)/i.exec(header ?? '');
  return match ? Number(match[1]) : 0;
}

const COMMON_RULES = [
  { header: 'x-content-type-options', equals: 'nosniff' },
  { header: 'x-frame-options', equals: 'DENY' },
  { header: 'server', absent: true },
  { header: 'x-powered-by', absent: true },
];

/**
 * @param {(name: string) => string | null} get lower-cased header lookup
 * @param {'api' | 'web'} surface
 * @param {{ requireHsts?: boolean }} [options] API HSTS is production-only by design
 * @returns {string[]} human-readable failures (empty means the surface passes)
 */
export function headerFailures(get, surface, options = {}) {
  const { requireHsts = true } = options;
  const failures = [];
  const csp = parseCsp(get('content-security-policy') ?? '');

  const check = (rules) => {
    for (const rule of rules) {
      const value = get(rule.header);
      if (rule.absent) {
        if (value !== null) failures.push(`${surface}: header ${rule.header} must not be sent`);
        continue;
      }
      if (value === null) {
        failures.push(`${surface}: missing header ${rule.header}`);
        continue;
      }
      if (rule.equals !== undefined && value !== rule.equals) {
        failures.push(`${surface}: header ${rule.header} must be "${rule.equals}" (got "${value}")`);
      }
      if (rule.includes !== undefined && !value.toLowerCase().includes(rule.includes.toLowerCase())) {
        failures.push(`${surface}: header ${rule.header} must include "${rule.includes}"`);
      }
      if (rule.custom && !rule.custom(value)) {
        failures.push(`${surface}: header ${rule.header} ${rule.description ?? 'is invalid'} (got "${value}")`);
      }
    }
  };

  check(COMMON_RULES);
  check([
    { header: 'referrer-policy', equals: 'strict-origin-when-cross-origin' },
    { header: 'permissions-policy', includes: 'geolocation=()' },
    { header: 'cross-origin-opener-policy', equals: 'same-origin' },
    { header: 'cross-origin-resource-policy', equals: 'same-site' },
  ]);
  if (requireHsts) {
    check([
      { header: 'strict-transport-security', custom: (value) => maxAge(value) >= 63072000, description: 'max-age must be at least 63072000' },
    ]);
  }

  // A JSON API legitimately hardens with default-src 'none'; the document host needs
  // script-src 'self'. Both surfaces must lock framing and the base URI.
  if (surface === 'api') {
    if (!directiveIncludes(csp, 'default-src', "'none'") && !directiveIncludes(csp, 'default-src', "'self'")) {
      failures.push("api: CSP default-src must be 'none' or 'self'");
    }
  } else {
    if (!directiveIncludes(csp, 'default-src', "'self'")) failures.push("web: CSP default-src must include 'self'");
    if (!directiveIncludes(csp, 'script-src', "'self'")) failures.push("web: CSP script-src must include 'self'");
    if (!directiveIncludes(csp, 'object-src', "'none'")) failures.push("web: CSP object-src must be 'none'");
    if (!directiveIncludes(csp, 'form-action', "'self'")) failures.push("web: CSP form-action must include 'self'");
  }
  if (directiveIncludes(csp, 'script-src', "'unsafe-inline'")) failures.push(`${surface}: CSP script-src must not allow 'unsafe-inline'`);
  if (directiveIncludes(csp, 'script-src', "'unsafe-eval'")) failures.push(`${surface}: CSP script-src must not allow 'unsafe-eval'`);
  if (!directiveIncludes(csp, 'frame-ancestors', "'none'")) failures.push(`${surface}: CSP frame-ancestors must be 'none'`);
  if (!directiveIncludes(csp, 'base-uri', "'none'")) failures.push(`${surface}: CSP base-uri must be 'none'`);

  return failures;
}