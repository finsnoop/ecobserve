/** Per-route document titles and descriptions (each page was "EcobServe — Sustainable Event Planner"). */
const SUFFIX = 'EcobServe';
const DEFAULT_TITLE = 'EcobServe — Sustainable Event Planner';

const TITLES: Array<[RegExp, string, string?]> = [
  [/^\/$/, DEFAULT_TITLE, 'Measure the footprint of your events, with numbers clients can check. Carbon, water and waste, reduction plans and client-ready reports.'],
  [/^\/how-it-works\/?$/, `How it works | ${SUFFIX}`, 'From a first estimate to a final report: measure, reduce and report an event footprint.'],
  [/^\/product\/?$/, `Product | ${SUFFIX}`, 'Measure, reduce, report and prove: what each EcobServe plan includes.'],
  [/^\/solutions\/?$/, `Solutions | ${SUFFIX}`, 'EcobServe for planners and agencies, corporate teams, venues and associations.'],
  [/^\/methodology\/?$/, `Methodology | ${SUFFIX}`, 'How EcobServe calculates an event footprint: formulas, published emission factors and stated assumptions.'],
  [/^\/pricing\/?$/, `Pricing | ${SUFFIX}`, 'Explorer is free. Planner is R499 a month and Impact Leader R1,999 a month.'],
  [/^\/faq\/?$/, `FAQ | ${SUFFIX}`, 'Answers on accuracy, plans, data protection, tax incentives and what you can claim publicly.'],
  [/^\/about\/?$/, `About | ${SUFFIX}`, 'Who is behind EcobServe, where we are and what we do and do not claim.'],
  [/^\/certifications\/?$/, `Certifications and compliance | ${SUFFIX}`, 'Our current security and privacy compliance status.'],
  [/^\/privacy\/?$/, `Privacy Policy | ${SUFFIX}`, 'How EcobServe handles personal information, including our POPIA statement.'],
  [/^\/terms\/?$/, `Terms of Service | ${SUFFIX}`],
  [/^\/cookies\/?$/, `Cookie Policy | ${SUFFIX}`],
  [/^\/contact\/?$/, `Contact | ${SUFFIX}`],
  [/^\/partners\/?$/, `Partners | ${SUFFIX}`],
  [/^\/press\/?$/, `Press | ${SUFFIX}`],
  [/^\/careers\/?$/, `Careers | ${SUFFIX}`],
  [/^\/api-docs\/?$/, `API documentation | ${SUFFIX}`, 'REST API reference for Enterprise organisations.'],
  [/^\/sample-certificate\/?$/, `Sample certificate | ${SUFFIX}`, 'What an EcobServe measured footprint certificate looks like.'],
  [/^\/benchmarks\/?$/, `Benchmarks | ${SUFFIX}`],
  [/^\/verify(\/.*)?$/, `Verify a certificate | ${SUFFIX}`],
  [/^\/login\/?$/, `Sign in | ${SUFFIX}`],
  [/^\/register\/?$/, `Create your account | ${SUFFIX}`],
  [/^\/forgot-password\/?$/, `Reset your password | ${SUFFIX}`],
  [/^\/reset-password\/?$/, `Choose a new password | ${SUFFIX}`],
  [/^\/verify-email\/?$/, `Verify your email | ${SUFFIX}`],
  [/^\/events\/?$/, `Events | ${SUFFIX}`],
  [/^\/calculator\/?$/, `Calculator | ${SUFFIX}`],
  [/^\/plan\/?$/, `Plan an event | ${SUFFIX}`],
  [/^\/results\/?$/, `Results & sources | ${SUFFIX}`],
  [/^\/reduction-options\/?$/, `Reduction options | ${SUFFIX}`],
  [/^\/costs\/?$/, `Cost & savings | ${SUFFIX}`],
  [/^\/save\/?$/, `Save event | ${SUFFIX}`],
  [/^\/certificates\/?$/, `Certificates | ${SUFFIX}`],
  [/^\/events\/[^/]+\/measure\/?$/, `Event measurement | ${SUFFIX}`],
  [/^\/clients\/?$/, `Clients | ${SUFFIX}`],
  [/^\/iso20121\/?$/, `ISO 20121 workspace | ${SUFFIX}`],
  [/^\/survey\//, `Travel survey | ${SUFFIX}`],
  [/^\/live\//, `Live screen | ${SUFFIX}`],
  [/^\/client\//, `Client results | ${SUFFIX}`],
  [/^\/supplier-data\//, `Supplier data request | ${SUFFIX}`],
  [/^\/payment\/success\/?$/, `Payment received | ${SUFFIX}`],
  [/^\/payment\/failed\/?$/, `Payment failed | ${SUFFIX}`],
];

export function pageMeta(pathname: string): { title: string; description?: string } {
  for (const [re, title, description] of TITLES) if (re.test(pathname)) return { title, description };
  return { title: DEFAULT_TITLE };
}

/** Sets document.title and the meta description for a route. */
export function applyPageMeta(pathname: string): void {
  const { title, description } = pageMeta(pathname);
  document.title = title;
  if (description) document.querySelector('meta[name="description"]')?.setAttribute('content', description);
}
