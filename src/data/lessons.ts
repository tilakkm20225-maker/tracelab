export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface Lesson {
  id: string;
  number: string;
  title: string;
  category: string;
  duration: string;
  difficulty: 'Foundational' | 'Intermediate' | 'Applied';
  summary: string;
  objectives: string[];
  sections: Array<{
    heading: string;
    body: string;
    code?: string;
    codeLabel?: string;
  }>;
  quiz: QuizQuestion[];
}

export const LESSONS: Lesson[] = [
  {
    id: 'http-security-headers',
    number: '01',
    title: 'HTTP Security Headers & CSP',
    category: 'Web Hardening',
    duration: '12 min',
    difficulty: 'Foundational',
    summary: 'Learn how browsers enforce Content-Security-Policy, HSTS, X-Frame-Options, X-Content-Type-Options, and Referrer-Policy.',
    objectives: [
      'Understand the threat each major response header mitigates.',
      'Identify weak directives such as unsafe-inline and short HSTS max-age.',
      'Write a production-ready baseline header policy for modern apps.',
    ],
    sections: [
      {
        heading: 'Why Response Headers Matter',
        body: 'HTTP response headers act as a browser-enforced contract. Even when application code contains a subtle defect, strong headers dramatically shrink blast radius by blocking unauthorized script origins, preventing clickjacking overlays, and stopping plaintext transport downgrades.',
      },
      {
        heading: 'Content-Security-Policy (CSP)',
        body: "CSP restricts where scripts, styles, frames, and objects may load. Avoid 'unsafe-inline' and 'unsafe-eval' in script-src because both undermine XSS protection. Prefer explicit origins or per-request cryptographic nonces, and set object-src 'none' and frame-ancestors 'none'.",
        codeLabel: 'Hardened Nginx Response Headers',
        code: `add_header Content-Security-Policy "default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none';" always;
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains; preload" always;
add_header X-Frame-Options "DENY" always;
add_header X-Content-Type-Options "nosniff" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;`,
      },
      {
        heading: 'Rolling Out Safely',
        body: 'Deploy strict CSP policies with Content-Security-Policy-Report-Only first. Inspect violation reports from staging and production traffic before flipping enforcement on, preventing accidental breakage of legitimate scripts or fonts.',
      },
    ],
    quiz: [
      {
        id: 'q1',
        question: "Which CSP directive configuration significantly weakens protection against XSS?",
        options: [
          "object-src 'none'",
          "script-src 'self' 'unsafe-inline'",
          "frame-ancestors 'none'",
          "base-uri 'self'",
        ],
        correctIndex: 1,
        explanation: "Allowing 'unsafe-inline' lets browsers execute injected inline scripts, defeating CSP's primary XSS mitigation.",
      },
      {
        id: 'q2',
        question: 'What is the recommended minimum max-age for production HSTS headers?',
        options: ['300 seconds (5 minutes)', '86400 seconds (1 day)', '31536000 seconds (1 year)', '0 seconds'],
        correctIndex: 2,
        explanation: 'A one-year max-age (31536000s) is the industry baseline so returning browsers stay pinned to HTTPS across long periods.',
      },
      {
        id: 'q3',
        question: 'Which header stops browsers from guessing the MIME type of served files?',
        options: ['Referrer-Policy: no-referrer', 'X-Content-Type-Options: nosniff', 'X-Frame-Options: DENY', 'Cache-Control: no-store'],
        correctIndex: 1,
        explanation: 'X-Content-Type-Options: nosniff forces browsers to honor the declared Content-Type header.',
      },
    ],
  },
  {
    id: 'url-phishing-analysis',
    number: '02',
    title: 'URL Anatomy & Phishing Detection',
    category: 'Threat Analysis',
    duration: '10 min',
    difficulty: 'Foundational',
    summary: 'Dissect suspicious links safely without visiting them using structural, encoding, and redirect indicators.',
    objectives: [
      'Separate the real registrable domain from deceptive subdomains.',
      'Spot authority @ tricks, punycode lookalikes, and double extensions.',
      'Recognize open-redirect query parameters inside otherwise trusted URLs.',
    ],
    sections: [
      {
        heading: 'Always Read From Right to Left',
        body: 'In a hostname like secure.login.company.example.zip, the actual domain you contact is example.zip — everything to the left is merely a subdomain controlled by the owner of example.zip. Always locate the first single slash after https:// and read backward from it.',
      },
      {
        heading: 'High-Risk Authority & Encoding Tricks',
        body: 'Attackers occasionally embed a trusted domain before an @ character (e.g., https://trusted.com@attacker.example/login). Browsers treat everything before @ as optional userinfo and connect strictly to attacker.example. Punycode prefixes (xn--) can likewise represent visually identical Unicode characters.',
        codeLabel: 'Suspicious URL Anatomy (Simulated Example)',
        code: `http://login.verify-account.xn--pypal-4ve.zip/billing?next=https://evil.example
  └─scheme  └─lure subdomains  └─IDN + high-abuse TLD  └─open redirect param`,
      },
    ],
    quiz: [
      {
        id: 'q1',
        question: 'In https://portal.bank.com@attacker-site.example/signin, which host does the browser actually contact?',
        options: ['portal.bank.com', 'bank.com', 'attacker-site.example', 'signin'],
        correctIndex: 2,
        explanation: 'Everything before the @ sign in the URL authority is interpreted as username info; the true destination host follows @.',
      },
      {
        id: 'q2',
        question: 'What does an xn-- prefix in a domain label indicate?',
        options: [
          'An internal corporate VPN domain',
          'A punycode-encoded internationalized (IDN) domain',
          'A verified government certificate',
          'A CDN cache node',
        ],
        correctIndex: 1,
        explanation: 'xn-- labels encode Unicode characters in ASCII and should be checked carefully for homograph spoofing.',
      },
    ],
  },
  {
    id: 'session-cookie-security',
    number: '03',
    title: 'Session & Cookie Hardening',
    category: 'Authentication',
    duration: '9 min',
    difficulty: 'Intermediate',
    summary: 'Protect authentication sessions against XSS theft, plaintext interception, and cross-site request forgery.',
    objectives: [
      'Configure Secure, HttpOnly, and SameSite cookie attributes properly.',
      'Differentiate session fixation risks from cookie theft.',
      'Audit Set-Cookie headers across authentication endpoints.',
    ],
    sections: [
      {
        heading: 'Three Essential Cookie Attributes',
        body: 'Every session cookie should declare HttpOnly (hides the cookie from client-side JavaScript), Secure (blocks transmission over plaintext HTTP), and SameSite (prevents browsers from sending cookies automatically on unintended cross-site POST requests).',
        codeLabel: 'Hardened Set-Cookie Header',
        code: `Set-Cookie: __Host-sid=<opaque-random-token>; Path=/; Secure; HttpOnly; SameSite=Lax`,
      },
      {
        heading: 'Prefix Hardening with __Host-',
        body: 'Prefixing a cookie with __Host- forces modern browsers to enforce Secure, Path=/, and absence of a Domain attribute—preventing sibling subdomains from overwriting session cookies.',
      },
    ],
    quiz: [
      {
        id: 'q1',
        question: 'Which cookie flag prevents client-side JavaScript (document.cookie) from reading the session token?',
        options: ['Secure', 'HttpOnly', 'SameSite=None', 'Max-Age'],
        correctIndex: 1,
        explanation: 'HttpOnly isolates the cookie from DOM script access, reducing the impact of XSS flaws.',
      },
      {
        id: 'q2',
        question: 'What additional guarantee does the __Host- cookie prefix provide?',
        options: [
          'Encrypts the cookie value with AES-256',
          'Requires Secure, Path=/, and no Domain attribute',
          'Prevents cookie expiration',
          'Allows cross-origin sharing',
        ],
        correctIndex: 1,
        explanation: 'The __Host- prefix prevents subdomain cookie-tossing and requires HTTPS transmission.',
      },
    ],
  },
  {
    id: 'xss-defense-encoding',
    number: '04',
    title: 'XSS Defense & Safe Rendering',
    category: 'Application Security',
    duration: '14 min',
    difficulty: 'Intermediate',
    summary: 'Eliminate cross-site scripting through context-aware output encoding, safe DOM APIs, and URL scheme validation.',
    objectives: [
      'Contrast safe framework bindings with raw HTML injection sinks.',
      'Validate dynamic href and src attributes against javascript: schemes.',
      'Combine coding discipline with CSP for layered defense.',
    ],
    sections: [
      {
        heading: 'Avoid Raw HTML Sinks',
        body: 'Modern component frameworks like React escape interpolated text automatically. XSS almost always re-enters through explicit opt-outs like dangerouslySetInnerHTML, innerHTML, document.write, or unvalidated markdown HTML renderers.',
        codeLabel: 'Safe vs. Unsafe URL Binding',
        code: `// Safe: allowlist web protocols before rendering user-supplied links
function safeHref(raw: string): string {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : '#';
  } catch {
    return '#';
  }
}`,
      },
      {
        heading: 'Defense in Depth',
        body: 'Treat input validation as a guardrail, context-aware output encoding as the primary control, and strict CSP + HttpOnly cookies as secondary containment layers if a defect ever ships.',
      },
    ],
    quiz: [
      {
        id: 'q1',
        question: 'Which dynamic link value can execute arbitrary JavaScript even when placed inside a normal React <a href={url}> tag?',
        options: [
          'https://example.com',
          '/dashboard',
          'javascript:alert(1)',
          '#section-1',
        ],
        correctIndex: 2,
        explanation: 'React escapes text content, not javascript: URLs inside href attributes; always validate protocols.',
      },
      {
        id: 'q2',
        question: 'What is the primary control against Cross-Site Scripting?',
        options: [
          'Hiding the Server header',
          'Context-aware output encoding and safe DOM APIs',
          'Blocking curl user agents',
          'Adding a longer password policy',
        ],
        correctIndex: 1,
        explanation: 'Safe rendering and context-aware output encoding prevent untrusted data from being parsed as executable code.',
      },
    ],
  },
  {
    id: 'access-control-zero-trust',
    number: '05',
    title: 'Broken Access Control & Ownership',
    category: 'Authorization',
    duration: '11 min',
    difficulty: 'Applied',
    summary: 'Prevent horizontal privilege escalation (IDOR) and enforce authorization at the backend and database rule layers.',
    objectives: [
      'Spot client-side-only access checks that attackers can bypass.',
      'Enforce ownerId scoping inside server endpoints and Firestore rules.',
      'Prevent mass-assignment / shadow field privilege escalation.',
    ],
    sections: [
      {
        heading: 'Never Trust Client Filters',
        body: 'Filtering a list in React or sending a where clause from the browser is a UX convenience, not a security boundary. Both API handlers and Firestore security rules must independently verify that resource.data.ownerId matches the authenticated caller.',
        codeLabel: 'Firestore Rule Ownership Enforcement',
        code: `match /vulnerabilities/{vulnId} {
  allow get: if isOwner(resource.data.ownerId);
  allow list: if isSignedIn() && resource.data.ownerId == request.auth.uid;
}`,
      },
      {
        heading: 'Guard Against Mass Assignment',
        body: 'When accepting update payloads, allowlist explicit editable fields (e.g., affectedKeys().hasOnly(...)) so callers cannot inject role, isAdmin, or ownerId overrides.',
      },
    ],
    quiz: [
      {
        id: 'q1',
        question: 'Why is hiding an admin button in the UI insufficient for security?',
        options: [
          'Buttons load slowly on mobile',
          'Attackers can call the backend API or Firestore directly',
          'Users can still bookmark the CSS file',
          'It breaks dark mode contrast',
        ],
        correctIndex: 1,
        explanation: 'Authorization must always be enforced on the server and in database security rules.',
      },
      {
        id: 'q2',
        question: 'What prevents an attacker from adding unexpected fields like isAdmin: true during an update?',
        options: [
          'Using a longer document ID',
          'Explicitly allowlisting mutable keys with hasOnly()',
          'Compressing the JSON payload',
          'Disabling CORS preflight',
        ],
        correctIndex: 1,
        explanation: 'Strict key allowlists block shadow field injection and privilege escalation.',
      },
    ],
  },
  {
    id: 'vapt-reporting-cvss',
    number: '06',
    title: 'VAPT Reporting & CVSS Triage',
    category: 'Governance',
    duration: '10 min',
    difficulty: 'Applied',
    summary: 'Translate technical security findings into prioritized, executive-ready vulnerability reports.',
    objectives: [
      'Write clear finding titles, reproducible impact statements, and actionable fixes.',
      'Align severity labels with CVSS v3.1 base score bands.',
      'Separate executive risk summaries from engineering remediation steps.',
    ],
    sections: [
      {
        heading: 'CVSS Severity Bands',
        body: 'Consistent severity mapping keeps engineering prioritization transparent: Critical (9.0–10.0), High (7.0–8.9), Medium (4.0–6.9), and Low (0.1–3.9). Always explain business context alongside the numerical score.',
      },
      {
        heading: 'Anatomy of a Strong Finding',
        body: 'Leadership cares about overall risk posture, affected systems, and remediation timelines. Engineers need exact observed evidence (e.g., header values or affected endpoints), CWE classification, and concrete verification steps after patching.',
      },
    ],
    quiz: [
      {
        id: 'q1',
        question: 'Which CVSS v3.1 range corresponds to a High severity finding?',
        options: ['0.1 – 3.9', '4.0 – 6.9', '7.0 – 8.9', '9.0 – 10.0'],
        correctIndex: 2,
        explanation: 'CVSS v3.1 maps 7.0–8.9 to High, 4.0–6.9 to Medium, 0.1–3.9 to Low, and 9.0–10.0 to Critical.',
      },
      {
        id: 'q2',
        question: 'What belongs in the Executive Summary of a VAPT report?',
        options: [
          'Full raw server stack traces',
          'Overall risk posture, scope, key counts, and strategic priorities',
          'Unredacted user passwords',
          'Individual developer commit hashes',
        ],
        correctIndex: 1,
        explanation: 'Executive summaries translate technical assessment outcomes into clear business risk and priorities.',
      },
    ],
  },
];
