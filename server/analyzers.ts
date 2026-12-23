export type FindingSeverity = 'Critical' | 'High' | 'Medium' | 'Low' | 'Pass' | 'Info';
export type RiskLevel = 'Critical' | 'High' | 'Medium' | 'Low' | 'Minimal';
export type Grade = 'A+' | 'A' | 'B' | 'C' | 'D' | 'F';

export interface AnalysisFinding {
  id: string;
  name: string;
  status: 'pass' | 'warn' | 'fail' | 'info';
  severity: FindingSeverity;
  value: string;
  message: string;
  recommendation: string;
}

export interface SimulatedTarget {
  id: string;
  label: string;
  hostname: string;
  environment: string;
  description: string;
  rawHeaders: string;
}

export const SIMULATED_HEADER_TARGETS: SimulatedTarget[] = [
  {
    id: 'vulnerable-shop',
    label: 'Vulnerable Shop',
    hostname: 'shop.lab.tracelab.local',
    environment: 'Simulated E-Commerce',
    description: 'Legacy storefront missing modern clickjacking, MIME-sniffing, and CSP protections.',
    rawHeaders: [
      'HTTP/1.1 200 OK',
      'Server: Apache/2.4.41 (Ubuntu)',
      'X-Powered-By: PHP/7.4.3',
      'Content-Type: text/html; charset=UTF-8',
      'Cache-Control: public, max-age=3600',
      'Set-Cookie: sessionid=abc123; Path=/',
    ].join('\n'),
  },
  {
    id: 'legacy-portal',
    label: 'Legacy Admin Portal',
    hostname: 'portal.lab.tracelab.local',
    environment: 'Simulated Intranet',
    description: 'Partially configured admin panel with weak CSP directives and short HSTS.',
    rawHeaders: [
      'HTTP/1.1 200 OK',
      'Server: nginx/1.18.0',
      'Content-Type: text/html; charset=utf-8',
      "Content-Security-Policy: default-src 'self' 'unsafe-inline' 'unsafe-eval' https:;",
      'Strict-Transport-Security: max-age=300',
      'X-Frame-Options: SAMEORIGIN',
      'Referrer-Policy: no-referrer-when-downgrade',
    ].join('\n'),
  },
  {
    id: 'fintech-api',
    label: 'Fintech Gateway API',
    hostname: 'api.lab.tracelab.local',
    environment: 'Simulated REST API',
    description: 'Modern API gateway with strong transport security and minor referrer policy gaps.',
    rawHeaders: [
      'HTTP/2 200',
      'Content-Type: application/json; charset=utf-8',
      "Content-Security-Policy: default-src 'none'; frame-ancestors 'none'; base-uri 'none';",
      'Strict-Transport-Security: max-age=31536000; includeSubDomains',
      'X-Content-Type-Options: nosniff',
      'X-Frame-Options: DENY',
      'Permissions-Policy: camera=(), microphone=(), geolocation=()',
    ].join('\n'),
  },
  {
    id: 'hardened-cloud',
    label: 'Hardened Cloud Console',
    hostname: 'console.lab.tracelab.local',
    environment: 'Simulated Reference Build',
    description: 'Best-practice production baseline passing all recommended HTTP response headers.',
    rawHeaders: [
      'HTTP/2 200',
      'Content-Type: text/html; charset=utf-8',
      "Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; upgrade-insecure-requests;",
      'Strict-Transport-Security: max-age=63072000; includeSubDomains; preload',
      'X-Frame-Options: DENY',
      'X-Content-Type-Options: nosniff',
      'Referrer-Policy: strict-origin-when-cross-origin',
      'Permissions-Policy: geolocation=(), microphone=(), camera=(), payment=()',
    ].join('\n'),
  },
];

function computeGrade(score: number): Grade {
  if (score >= 95) return 'A+';
  if (score >= 85) return 'A';
  if (score >= 70) return 'B';
  if (score >= 55) return 'C';
  if (score >= 40) return 'D';
  return 'F';
}

function postureScoreToRisk(score: number): RiskLevel {
  if (score >= 90) return 'Minimal';
  if (score >= 75) return 'Low';
  if (score >= 55) return 'Medium';
  if (score >= 35) return 'High';
  return 'Critical';
}

function riskScoreToGrade(riskScore: number): Grade {
  return computeGrade(Math.max(0, 100 - riskScore));
}

function riskScoreToLevel(riskScore: number): RiskLevel {
  if (riskScore >= 75) return 'Critical';
  if (riskScore >= 55) return 'High';
  if (riskScore >= 30) return 'Medium';
  if (riskScore >= 12) return 'Low';
  return 'Minimal';
}

export function parseRawHeaders(raw: string): Record<string, string> {
  const trimmed = raw.trim();
  const parsed: Record<string, string> = {};

  if (trimmed.startsWith('{')) {
    try {
      const obj = JSON.parse(trimmed) as Record<string, unknown>;
      if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
        for (const [k, v] of Object.entries(obj)) {
          const key = k.trim().toLowerCase();
          if (key && typeof v === 'string') {
            parsed[key] = v.trim();
          }
        }
        return parsed;
      }
    } catch {
      // Fall through to line-based parser
    }
  }

  const lines = trimmed.split(/\r?\n/);
  for (const line of lines) {
    const clean = line.trim();
    if (!clean || /^HTTP\/\d(\.\d)?\s+\d{3}/i.test(clean)) continue;
    const colonIdx = clean.indexOf(':');
    if (colonIdx <= 0) continue;
    const key = clean.slice(0, colonIdx).trim().toLowerCase();
    const val = clean.slice(colonIdx + 1).trim();
    if (!key) continue;
    parsed[key] = parsed[key] ? `${parsed[key]}; ${val}` : val;
  }

  return parsed;
}

export function analyzeHttpHeaders(params: {
  target: string;
  sourceMode: 'simulated' | 'manual';
  rawHeaders: string;
}) {
  const headers = parseRawHeaders(params.rawHeaders);
  const findings: AnalysisFinding[] = [];
  let score = 0;

  // 1. Content-Security-Policy (30 pts)
  const csp = headers['content-security-policy'] ?? '';
  if (!csp) {
    findings.push({
      id: 'csp',
      name: 'Content-Security-Policy',
      status: 'fail',
      severity: 'High',
      value: 'Missing',
      message: 'No Content-Security-Policy header detected. Browsers have no restriction on script, style, or frame sources.',
      recommendation: "Add a strict policy such as: default-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none';",
    });
  } else {
    const lower = csp.toLowerCase();
    const issues: string[] = [];
    let cspPts = 30;
    if (lower.includes("'unsafe-inline'")) {
      issues.push("permits 'unsafe-inline'");
      cspPts -= 9;
    }
    if (lower.includes("'unsafe-eval'")) {
      issues.push("permits 'unsafe-eval'");
      cspPts -= 9;
    }
    if (/(^|\s)\*(\s|;|$)/.test(lower)) {
      issues.push('uses wildcard (*) source');
      cspPts -= 8;
    }
    if (!lower.includes('default-src') && !lower.includes('script-src')) {
      issues.push('missing default-src or script-src directive');
      cspPts -= 8;
    }
    if (!lower.includes('frame-ancestors')) {
      issues.push('missing frame-ancestors directive');
      cspPts -= 3;
    }
    cspPts = Math.max(4, cspPts);
    score += cspPts;
    if (issues.length === 0) {
      findings.push({
        id: 'csp',
        name: 'Content-Security-Policy',
        status: 'pass',
        severity: 'Pass',
        value: csp.slice(0, 180),
        message: 'Strict CSP configured without unsafe script directives or open wildcards.',
        recommendation: 'Continue enforcing nonce- or hash-based policies as new third-party integrations are added.',
      });
    } else {
      findings.push({
        id: 'csp',
        name: 'Content-Security-Policy',
        status: 'warn',
        severity: cspPts < 16 ? 'High' : 'Medium',
        value: csp.slice(0, 180),
        message: `CSP is present but weakened: ${issues.join(', ')}.`,
        recommendation: "Remove 'unsafe-inline'/'unsafe-eval', replace wildcards with explicit origins, and define frame-ancestors.",
      });
    }
  }

  // 2. Strict-Transport-Security (25 pts)
  const hsts = headers['strict-transport-security'] ?? '';
  if (!hsts) {
    findings.push({
      id: 'hsts',
      name: 'Strict-Transport-Security',
      status: 'fail',
      severity: 'High',
      value: 'Missing',
      message: 'HSTS is not enforced. Clients may connect over plaintext HTTP before redirecting.',
      recommendation: 'Set Strict-Transport-Security: max-age=31536000; includeSubDomains; preload',
    });
  } else {
    const maxAgeMatch = hsts.match(/max-age\s*=\s*(\d+)/i);
    const maxAge = maxAgeMatch ? Number(maxAgeMatch[1]) : 0;
    const hasSub = /includesubdomains/i.test(hsts);
    const hasPreload = /preload/i.test(hsts);
    let hstsPts = 0;
    const notes: string[] = [];

    if (maxAge >= 31536000) hstsPts += 17;
    else if (maxAge >= 15768000) {
      hstsPts += 12;
      notes.push('max-age is below 1 year (31536000s)');
    } else {
      hstsPts += 5;
      notes.push(`max-age is too short (${maxAge}s)`);
    }

    if (hasSub) hstsPts += 5;
    else notes.push('missing includeSubDomains');

    if (hasPreload) hstsPts += 3;
    else notes.push('preload directive not enabled');

    score += hstsPts;
    const isStrong = maxAge >= 31536000 && hasSub;
    findings.push({
      id: 'hsts',
      name: 'Strict-Transport-Security',
      status: isStrong ? 'pass' : 'warn',
      severity: isStrong ? 'Pass' : maxAge < 86400 ? 'High' : 'Medium',
      value: hsts.slice(0, 140),
      message: notes.length === 0
        ? 'HSTS enforces HTTPS for at least 1 year including subdomains with preload enabled.'
        : `HSTS configured with caveats: ${notes.join(', ')}.`,
      recommendation: 'Use max-age=31536000 (or 63072000), includeSubDomains, and submit to preload once HTTPS covers all hosts.',
    });
  }

  // 3. X-Frame-Options (15 pts)
  const xfo = (headers['x-frame-options'] ?? '').toUpperCase();
  if (!xfo) {
    findings.push({
      id: 'x-frame-options',
      name: 'X-Frame-Options',
      status: 'fail',
      severity: 'Medium',
      value: 'Missing',
      message: 'Page does not set X-Frame-Options, increasing exposure to legacy clickjacking attacks.',
      recommendation: 'Set X-Frame-Options: DENY (or SAMEORIGIN if same-origin framing is required).',
    });
  } else if (xfo === 'DENY' || xfo === 'SAMEORIGIN') {
    score += 15;
    findings.push({
      id: 'x-frame-options',
      name: 'X-Frame-Options',
      status: 'pass',
      severity: 'Pass',
      value: xfo,
      message: `Framing protection active (${xfo}).`,
      recommendation: "Pair with CSP frame-ancestors 'none' or 'self' for modern browser defense in depth.",
    });
  } else {
    score += 5;
    findings.push({
      id: 'x-frame-options',
      name: 'X-Frame-Options',
      status: 'warn',
      severity: 'Medium',
      value: xfo.slice(0, 100),
      message: 'Deprecated or unrecognized X-Frame-Options value detected.',
      recommendation: "Replace with X-Frame-Options: DENY or SAMEORIGIN and use CSP frame-ancestors.",
    });
  }

  // 4. X-Content-Type-Options (12 pts)
  const xcto = (headers['x-content-type-options'] ?? '').toLowerCase();
  if (xcto === 'nosniff') {
    score += 12;
    findings.push({
      id: 'x-content-type-options',
      name: 'X-Content-Type-Options',
      status: 'pass',
      severity: 'Pass',
      value: 'nosniff',
      message: 'MIME-type sniffing is disabled, preventing unintended script execution from mislabeled content.',
      recommendation: 'Keep nosniff enabled on all HTML, JSON, and uploaded asset responses.',
    });
  } else {
    findings.push({
      id: 'x-content-type-options',
      name: 'X-Content-Type-Options',
      status: 'fail',
      severity: 'Medium',
      value: xcto || 'Missing',
      message: 'Missing or invalid X-Content-Type-Options header allows MIME-type sniffing in older browsers.',
      recommendation: 'Set X-Content-Type-Options: nosniff on every HTTP response.',
    });
  }

  // 5. Referrer-Policy (10 pts)
  const ref = (headers['referrer-policy'] ?? '').toLowerCase();
  const strongRef = ['no-referrer', 'strict-origin', 'strict-origin-when-cross-origin', 'same-origin'];
  const weakRef = ['unsafe-url', 'no-referrer-when-downgrade', 'origin', 'origin-when-cross-origin'];
  if (!ref) {
    findings.push({
      id: 'referrer-policy',
      name: 'Referrer-Policy',
      status: 'fail',
      severity: 'Low',
      value: 'Missing',
      message: 'No Referrer-Policy declared. Sensitive path segments or tokens may leak across origins.',
      recommendation: 'Set Referrer-Policy: strict-origin-when-cross-origin (or no-referrer for private consoles).',
    });
  } else if (strongRef.some((policy) => ref === policy)) {
    score += 10;
    findings.push({
      id: 'referrer-policy',
      name: 'Referrer-Policy',
      status: 'pass',
      severity: 'Pass',
      value: ref,
      message: 'Privacy-preserving Referrer-Policy is active.',
      recommendation: 'No change required.',
    });
  } else if (weakRef.some((policy) => ref === policy)) {
    score += 4;
    findings.push({
      id: 'referrer-policy',
      name: 'Referrer-Policy',
      status: 'warn',
      severity: 'Low',
      value: ref,
      message: `Referrer-Policy (${ref}) may reveal full URLs or cross-origin metadata.`,
      recommendation: 'Upgrade to strict-origin-when-cross-origin or no-referrer.',
    });
  } else {
    score += 2;
    findings.push({
      id: 'referrer-policy',
      name: 'Referrer-Policy',
      status: 'warn',
      severity: 'Low',
      value: ref.slice(0, 100),
      message: 'Unrecognized Referrer-Policy directive.',
      recommendation: 'Use strict-origin-when-cross-origin.',
    });
  }

  // 6. Permissions-Policy (8 pts)
  const pp = headers['permissions-policy'] ?? '';
  if (pp) {
    score += 8;
    findings.push({
      id: 'permissions-policy',
      name: 'Permissions-Policy',
      status: 'pass',
      severity: 'Pass',
      value: pp.slice(0, 140),
      message: 'Browser feature restrictions configured via Permissions-Policy.',
      recommendation: 'Audit directives periodically to keep unused APIs disabled.',
    });
  } else {
    findings.push({
      id: 'permissions-policy',
      name: 'Permissions-Policy',
      status: 'info',
      severity: 'Low',
      value: 'Missing',
      message: 'Permissions-Policy is omitted. Powerful browser APIs rely on default browser prompts.',
      recommendation: 'Consider setting Permissions-Policy: camera=(), microphone=(), geolocation=()',
    });
  }

  // Bonus informational checks: Server / X-Powered-By leakage & Set-Cookie flags
  const serverHdr = headers['server'];
  if (serverHdr && /\d+\.\d+/.test(serverHdr)) {
    score = Math.max(0, score - 3);
    findings.push({
      id: 'server-disclosure',
      name: 'Server Version Disclosure',
      status: 'warn',
      severity: 'Low',
      value: serverHdr.slice(0, 100),
      message: 'Detailed server version banner exposed, aiding targeted fingerprinting.',
      recommendation: 'Strip version numbers from the Server response header at the reverse proxy.',
    });
  }

  const poweredBy = headers['x-powered-by'];
  if (poweredBy) {
    score = Math.max(0, score - 3);
    findings.push({
      id: 'x-powered-by',
      name: 'X-Powered-By Disclosure',
      status: 'warn',
      severity: 'Low',
      value: poweredBy.slice(0, 100),
      message: 'Backend framework/runtime identifier is exposed in response headers.',
      recommendation: 'Disable X-Powered-By in your application server configuration.',
    });
  }

  const setCookie = headers['set-cookie'];
  if (setCookie) {
    const lc = setCookie.toLowerCase();
    const missingFlags: string[] = [];
    if (!lc.includes('secure')) missingFlags.push('Secure');
    if (!lc.includes('httponly')) missingFlags.push('HttpOnly');
    if (!lc.includes('samesite')) missingFlags.push('SameSite');
    if (missingFlags.length > 0) {
      findings.push({
        id: 'cookie-flags',
        name: 'Session Cookie Attributes',
        status: 'warn',
        severity: 'Medium',
        value: setCookie.slice(0, 120),
        message: `Set-Cookie is missing defensive attribute(s): ${missingFlags.join(', ')}.`,
        recommendation: 'Append Secure; HttpOnly; SameSite=Lax (or Strict) to authentication cookies.',
      });
    }
  }

  const finalScore = Math.max(0, Math.min(100, Math.round(score)));
  const grade = computeGrade(finalScore);
  const riskLevel = postureScoreToRisk(finalScore);
  const passCount = findings.filter((f) => f.status === 'pass').length;
  const failCount = findings.filter((f) => f.status === 'fail').length;
  const warnCount = findings.filter((f) => f.status === 'warn').length;

  return {
    type: 'header' as const,
    target: params.target.slice(0, 500),
    sourceMode: params.sourceMode,
    score: finalScore,
    grade,
    riskLevel,
    headerCount: Object.keys(headers).length,
    summary: `Scored ${finalScore}/100 (${grade}) across ${Object.keys(headers).length} parsed headers — ${passCount} passed, ${warnCount} warnings, ${failCount} missing critical headers.`,
    findings: findings.slice(0, 20),
    parsedHeaders: headers,
  };
}

const SUSPICIOUS_TLDS = new Set([
  'zip', 'mov', 'tk', 'ml', 'ga', 'cf', 'gq', 'top', 'click', 'xyz', 'rest', 'work', 'support', 'buzz', 'icu',
]);

const SHORTENERS = new Set([
  'bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'ow.ly', 'is.gd', 'buff.ly', 'rb.gy', 'cutt.ly', 'shorturl.at',
]);

const PHISHING_KEYWORDS = [
  'login', 'signin', 'verify', 'verification', 'secure', 'account', 'update',
  'password', 'billing', 'wallet', 'suspended', 'confirm', 'oauth', 'token', 'banking',
];

const OPEN_REDIRECT_PARAMS = ['redirect', 'redirect_uri', 'url', 'next', 'return', 'dest', 'destination', 'goto', 'callback'];

export function analyzeUrlStatic(rawInput: string) {
  const trimmed = rawInput.trim();
  const findings: AnalysisFinding[] = [];
  let riskScore = 0;

  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) {
    return {
      type: 'url' as const,
      target: trimmed.slice(0, 500),
      sourceMode: 'static' as const,
      score: 98,
      grade: 'F' as Grade,
      riskLevel: 'Critical' as RiskLevel,
      summary: 'Dangerous non-HTTP URI scheme detected. This link can execute scripts or access unintended resources.',
      parsedUrl: { protocol: trimmed.split(':')[0] + ':', hostname: 'N/A', port: '', pathname: '', search: '' },
      findings: [
        {
          id: 'dangerous-scheme',
          name: 'Dangerous URI Scheme',
          status: 'fail' as const,
          severity: 'Critical' as FindingSeverity,
          value: trimmed.slice(0, 120),
          message: 'Non-web URI scheme (javascript:/data:/vbscript:/file:) is strongly associated with XSS or local abuse.',
          recommendation: 'Block non-HTTP(S) schemes before rendering links or redirecting users.',
        },
      ],
    };
  }

  let normalized = trimmed;
  if (!/^https?:\/\//i.test(normalized)) {
    normalized = `https://${normalized}`;
  }

  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    throw new Error('Please enter a valid URL (e.g. https://portal.example.com/login).');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http:// and https:// URLs are supported for inspection.');
  }

  const hostname = parsed.hostname.toLowerCase();
  const labels = hostname.split('.').filter(Boolean);
  const tld = labels.length > 1 ? labels[labels.length - 1] : '';

  // 1. Transport Encryption
  if (parsed.protocol === 'http:') {
    riskScore += 22;
    findings.push({
      id: 'plaintext-http',
      name: 'Transport Protocol (HTTP)',
      status: 'fail',
      severity: 'High',
      value: 'http://',
      message: 'Unencrypted HTTP protocol transmits credentials, cookies, and data in plaintext.',
      recommendation: 'Verify HTTPS availability and avoid submitting sensitive data over HTTP.',
    });
  } else {
    findings.push({
      id: 'https-ok',
      name: 'Transport Protocol (HTTPS)',
      status: 'pass',
      severity: 'Pass',
      value: 'https://',
      message: 'Uses HTTPS encrypted scheme indicator (TLS certificate not probed offline).',
      recommendation: 'Still verify certificate issuer and domain spelling in the browser.',
    });
  }

  // 2. Credential / @ authority trick
  if (parsed.username || parsed.password || trimmed.includes('@')) {
    const beforePath = trimmed.split('/').slice(0, 3).join('/');
    if (beforePath.includes('@')) {
      riskScore += 28;
      findings.push({
        id: 'userinfo-trick',
        name: 'Embedded @ Authority Trick',
        status: 'fail',
        severity: 'Critical',
        value: parsed.username ? `${parsed.username}@${hostname}` : '@ in authority',
        message: 'URL includes userinfo before @. Attackers use this to disguise the true destination host.',
        recommendation: 'Treat the link as suspicious; only the hostname after the final @ is contacted.',
      });
    }
  }

  // 3. IP-literal hostname
  const isIPv4 = /^(\d{1,3}\.){3}\d{1,3}$/.test(hostname);
  const isIPv6 = hostname.startsWith('[') && hostname.endsWith(']');
  if (isIPv4 || isIPv6) {
    riskScore += 24;
    const isPrivate =
      hostname === '127.0.0.1' ||
      hostname.startsWith('10.') ||
      hostname.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(hostname) ||
      hostname === '169.254.169.254';
    findings.push({
      id: 'ip-hostname',
      name: isPrivate ? 'Private / Loopback IP Host' : 'Direct IP Address Hostname',
      status: 'fail',
      severity: isPrivate ? 'High' : 'Medium',
      value: hostname,
      message: isPrivate
        ? 'URL targets an internal, loopback, or cloud metadata IP address.'
        : 'Legitimate public services rarely ask users to visit a bare IP address.',
      recommendation: 'Verify ownership before opening direct IP links.',
    });
  }

  // 4. Punycode / IDN Homograph check
  if (hostname.includes('xn--')) {
    riskScore += 26;
    findings.push({
      id: 'punycode',
      name: 'Punycode / IDN Hostname',
      status: 'fail',
      severity: 'High',
      value: hostname,
      message: 'Hostname contains punycode encoding (xn--), which can conceal lookalike characters.',
      recommendation: 'Inspect the decoded Unicode domain carefully for homograph spoofing.',
    });
  }

  // 5. Subdomain depth
  if (labels.length >= 4 && !isIPv4) {
    riskScore += 14;
    findings.push({
      id: 'subdomain-depth',
      name: 'Excessive Subdomain Depth',
      status: 'warn',
      severity: 'Medium',
      value: `${labels.length} domain labels`,
      message: 'Deeply nested subdomains are frequently used to push a deceptive brand name to the left.',
      recommendation: `Verify the registrable base domain (${labels.slice(-2).join('.')}).`,
    });
  }

  // 6. Suspicious TLD
  if (tld && SUSPICIOUS_TLDS.has(tld)) {
    riskScore += 15;
    findings.push({
      id: 'suspicious-tld',
      name: 'High-Abuse Top-Level Domain',
      status: 'warn',
      severity: 'Medium',
      value: `.${tld}`,
      message: `The .${tld} TLD experiences elevated abuse rates in phishing and deceptive campaigns.`,
      recommendation: 'Cross-check the sender and domain reputation before interacting.',
    });
  }

  // 7. URL Shortener
  if (SHORTENERS.has(hostname)) {
    riskScore += 16;
    findings.push({
      id: 'shortener',
      name: 'URL Shortener Detected',
      status: 'warn',
      severity: 'Medium',
      value: hostname,
      message: 'Shortened links mask their final destination domain from the user.',
      recommendation: 'Expand the link using a safe preview service before clicking.',
    });
  }

  // 8. Non-standard port
  if (parsed.port && !['80', '443'].includes(parsed.port)) {
    riskScore += 12;
    findings.push({
      id: 'nonstandard-port',
      name: 'Non-Standard Port',
      status: 'warn',
      severity: 'Low',
      value: `:${parsed.port}`,
      message: 'Standard public websites serve on ports 80 or 443; custom ports can indicate shadow or test services.',
      recommendation: 'Confirm the target port belongs to an authorized service.',
    });
  }

  // 9. Phishing keyword lures
  const combinedPath = `${hostname}${parsed.pathname}`.toLowerCase();
  const matchedKeywords = PHISHING_KEYWORDS.filter((kw) => combinedPath.includes(kw));
  if (matchedKeywords.length >= 2) {
    riskScore += 16;
    findings.push({
      id: 'phishing-keywords',
      name: 'Multiple Account Lure Keywords',
      status: 'warn',
      severity: 'Medium',
      value: matchedKeywords.slice(0, 5).join(', '),
      message: 'URL combines multiple authentication or urgency keywords often seen in credential phishing.',
      recommendation: 'Navigate directly to the service using a known bookmark instead of following this link.',
    });
  } else if (matchedKeywords.length === 1) {
    findings.push({
      id: 'auth-keyword',
      name: 'Authentication Context Keyword',
      status: 'info',
      severity: 'Low',
      value: matchedKeywords[0],
      message: 'URL path references authentication or account management.',
      recommendation: 'Confirm the registrable domain matches the expected organization.',
    });
  }

  // 10. Open redirect / suspicious query params
  const redirectHits: string[] = [];
  for (const [k, v] of parsed.searchParams.entries()) {
    const lk = k.toLowerCase();
    if (OPEN_REDIRECT_PARAMS.includes(lk) && /^https?:\/\//i.test(v)) {
      redirectHits.push(`${k}=${v.slice(0, 40)}`);
    }
  }
  if (redirectHits.length > 0) {
    riskScore += 18;
    findings.push({
      id: 'open-redirect',
      name: 'External Redirect Parameter',
      status: 'warn',
      severity: 'Medium',
      value: redirectHits[0],
      message: 'Query string passes an external URL inside a redirect parameter, a common open-redirect phishing vector.',
      recommendation: 'Validate redirect targets against an explicit allowlist on the server.',
    });
  }

  // 11. Double file extensions
  if (/\.(pdf|doc|docx|xls|xlsx|jpg|png|txt)\.(exe|scr|bat|cmd|js|vbs|ps1|zip)$/i.test(parsed.pathname)) {
    riskScore += 30;
    findings.push({
      id: 'double-extension',
      name: 'Double File Extension',
      status: 'fail',
      severity: 'Critical',
      value: parsed.pathname.slice(-40),
      message: 'File path disguises an executable or script payload with a document extension.',
      recommendation: 'Do not download or execute this file.',
    });
  }

  // 12. Excessive URL length or heavy encoding
  const encodedMatches = trimmed.match(/%[0-9a-f]{2}/gi) ?? [];
  if (trimmed.length > 140 || encodedMatches.length >= 6) {
    riskScore += 10;
    findings.push({
      id: 'obfuscation',
      name: 'Long / Heavily Encoded URL',
      status: 'warn',
      severity: 'Low',
      value: `${trimmed.length} chars · ${encodedMatches.length} encoded sequences`,
      message: 'Unusually long or percent-encoded URLs can obscure malicious payloads or redirect targets.',
      recommendation: 'Decode and review parameters before trusting the link.',
    });
  }

  const finalRisk = Math.max(0, Math.min(100, Math.round(riskScore)));
  const grade = riskScoreToGrade(finalRisk);
  const riskLevel = riskScoreToLevel(finalRisk);

  if (findings.length === 1 && findings[0].status === 'pass') {
    findings.push({
      id: 'structure-clean',
      name: 'Domain Structure & Encoding',
      status: 'pass',
      severity: 'Pass',
      value: hostname,
      message: 'No suspicious TLDs, IP hostnames, punycode, redirect traps, or deceptive keywords detected statically.',
      recommendation: 'Static inspection only — no outbound request was sent to the host.',
    });
  }

  return {
    type: 'url' as const,
    target: normalized.slice(0, 500),
    sourceMode: 'static' as const,
    score: finalRisk,
    grade,
    riskLevel,
    parsedUrl: {
      protocol: parsed.protocol,
      hostname,
      port: parsed.port,
      pathname: parsed.pathname,
      search: parsed.search,
    },
    summary: `Risk score ${finalRisk}/100 (${riskLevel}) across static URL inspection — ${findings.filter((f) => f.status === 'fail' || f.status === 'warn').length} risk indicator(s) flagged.`,
    findings: findings.slice(0, 20),
  };
}
