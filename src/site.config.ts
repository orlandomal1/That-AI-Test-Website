/**
 * Single source of truth for everything that is not yet cleared for publication.
 *
 * Nothing in `approvedValue` reaches rendered output while `approved` is false. Flip one boolean
 * here and the prose, page title, meta description, OG image, robots meta, sitemap and robots.txt
 * all change together — see src/lib/approvals.ts and src/lib/seo.ts.
 *
 * Do not invent values. Every default and approvedValue below comes verbatim from the brief.
 */

export type ApprovalKey =
  | 'client_halcyon'
  | 'client_purepadel'
  | 'quote_wetravel'
  | 'quote_halcyon'
  | 'quote_purepadel'
  | 'screenshots_purepadel'
  | 'member_count_purepadel'
  | 'audit_findings_purepadel';

export interface ApprovalEntry {
  /** Flip to true only on written client approval. */
  approved: boolean;
  /** Anonymised, always-publishable fallback. Rendered while `approved` is false. */
  default: string;
  /** The real value. NEVER rendered while `approved` is false. */
  approvedValue: string;
  /**
   * true  → renders nothing at all while unapproved. Block-level only: a key with this set can
   *         never be used mid-sentence, because an empty string would break the prose. The zod
   *         superRefine in src/content.config.ts enforces that.
   * false → renders `default`.
   */
  hideWhenUnapproved?: boolean;
  /**
   * Other anonymised phrasings of this value. Once `approved` is true none of them may appear in
   * the built site: the leak test fails on any it finds, as it does on a stale `default`.
   */
  descriptors?: readonly string[];
  /** Shown on the dev-only /approvals dashboard. */
  note?: string;
}

export const approvals = {
  client_halcyon: {
    approved: true,
    default: 'A UK luxury golf travel operator',
    approvedValue: 'Halcyon Golf Travel',
    descriptors: ['golf travel operator', 'travel operator'],
    note: 'Approved 21 Dec 2026. Gates noindex on /work/halcyon.',
  },
  client_purepadel: {
    approved: true,
    default: 'A UK padel club chain',
    approvedValue: 'Pure Padel',
    descriptors: ['padel club chain', 'club chain', 'sport and leisure operator'],
    note: 'Approved 21 Dec 2026. Gates noindex on /work/purepadel.',
  },
  quote_wetravel: {
    approved: false,
    default: '',
    approvedValue: '',
    hideWhenUnapproved: true,
    note: 'WeTravel engineering, verbatim email. Requires WeTravel’s permission, not the client’s.',
  },
  quote_halcyon: {
    approved: false,
    default: '',
    approvedValue: '',
    hideWhenUnapproved: true,
    note: 'None yet.',
  },
  quote_purepadel: {
    approved: false,
    default: '',
    approvedValue: '',
    hideWhenUnapproved: true,
    note: 'None yet — everything on file is paraphrased, so nothing is quotable.',
  },
  screenshots_purepadel: {
    approved: false,
    default: '',
    approvedValue: '',
    hideWhenUnapproved: true,
    note: 'Falls back to the bridge diagram via the <Approved> pending slot. Needs written client approval.',
  },
  member_count_purepadel: {
    approved: false,
    default: '',
    approvedValue: 'tens of thousands of members',
    hideWhenUnapproved: true,
    note: 'Brief: “Do not state the member count.” No prose fallback — any softer figure would itself be an unapproved claim.',
  },
  audit_findings_purepadel: {
    approved: false,
    default: '',
    approvedValue: '',
    note: 'Site audit card in AppMockups: the findings in src/data/audit.json show with an "illustrative" pill until approved. Approving removes the pill; it renders no text of its own.',
  },
} as const satisfies Record<ApprovalKey, ApprovalEntry>;

/**
 * Every number a service figure shows (src/components: DashboardFlow, RunLog, OneOutput,
 * AppMockups, Blueprint). Prompt B: "Any number shown anywhere must come from the approval config."
 * Figure copy refers to these as {fig:key}; src/lib/figures.ts fails the build on any other digit.
 *
 * confirmed: a real, publishable figure. illustrative: an example that shows the pattern; every
 * figure that shows one carries an "illustrative" or "example figure" label next to it.
 */
export type FigureKey =
  | 'quote_seconds'
  | 'runlog_clock_start'
  | 'runlog_records_example'
  | 'loyalty_stamps_total'
  | 'loyalty_stamps_earned'
  | 'audit_findings_count'
  | 'followup_day_1'
  | 'followup_day_2'
  | 'followup_day_3'
  | 'library_photos'
  | 'library_folders';

export interface Figure {
  value: string;
  status: 'confirmed' | 'illustrative';
  note: string;
}

export const figures = {
  quote_seconds: {
    value: '10 s',
    status: 'confirmed',
    note: 'Halcyon: one click and about ten seconds per trip quote. The only confirmed figure.',
  },
  runlog_clock_start: {
    value: '09:41:07',
    status: 'illustrative',
    note: 'RunLog: where its fake clock starts. Not a real run.',
  },
  runlog_records_example: {
    value: '1284',
    status: 'illustrative',
    note: 'RunLog: the counter\'s starting value, labelled "example figure". +1 per completed run.',
  },
  loyalty_stamps_total: {
    value: '10',
    status: 'illustrative',
    note: 'AppMockups phone: stamps on the loyalty card (a 5 x 2 grid). Mockup, not the client app.',
  },
  loyalty_stamps_earned: {
    value: '7',
    status: 'illustrative',
    note: 'AppMockups phone: stamps that fill when the mockup comes on screen.',
  },
  audit_findings_count: {
    value: '4',
    status: 'illustrative',
    note: 'AppMockups audit card: "N findings". Must equal the findings in src/data/audit.json; the build checks.',
  },
  followup_day_1: {
    value: '1',
    status: 'illustrative',
    note: 'Blueprint lead-handling follow-up ladder, first nudge. The pattern, not a client setting.',
  },
  followup_day_2: {
    value: '3',
    status: 'illustrative',
    note: 'Blueprint follow-up ladder, second nudge.',
  },
  followup_day_3: {
    value: '7',
    status: 'illustrative',
    note: 'Blueprint follow-up ladder: the lead comes back to you.',
  },
  library_photos: {
    value: '12,000',
    status: 'confirmed',
    note: 'Smart image library (Pure Padel): photos in the library. Confirmed in Prompt C.',
  },
  library_folders: {
    value: '800',
    status: 'confirmed',
    note: 'Smart image library (Pure Padel): folders the photos sat in. Confirmed in Prompt C. The Work card says 796, its own copy.',
  },
} as const satisfies Record<FigureKey, Figure>;

/**
 * Case-study routes and the approval key that gates them. Drives noindex, the sitemap filter and
 * robots.txt from one place. Brief §6: both case studies carry noindex until at least the
 * client-name variable is approved.
 */
export const routeGates: Record<string, ApprovalKey> = {
  '/work/halcyon': 'client_halcyon',
  '/work/purepadel': 'client_purepadel',
};

/**
 * Terms that must never appear in rendered output, but which are not approval variables and so are
 * invisible to assertPublicSafe(). From the brief's "Never on this page" lists.
 * Checked against the built dist/ by `npm run leaktest`.
 */
export const forbiddenStrings: readonly string[] = [
  // Halcyon — pricing, identifiers, commercial arrangements
  '83,000',
  '£550',
  'referral',
  'IP arrangement',
  // Pure Padel — fee, relationship, member count, economy internals
  'friendship',
  'points economy',
  'Playtomic API write',
  // Both — figures the brief forbids anywhere on the site
  'hours saved',
  'ROI',
];

export const site = {
  name: 'That AI Consultancy',
  shortName: 'That AI',
  tagline: 'Intelligence, bridged.',
  url: 'https://thataiconsultancy.com',
} as const;

/**
 * TODO — placeholders. Supply real values before launch.
 * The CTA falls back to `mailto:` while bookingUrl is null.
 */
export const contact = {
  bookingUrl: null as string | null,
  email: 'orlando@thataiconsultancy.com',
  linkedin: 'https://www.linkedin.com/company/that-ai-consultancy',
  /** Companies House number. The footer's registration line renders only once this is set. */
  companyNumber: null as string | null,
} as const;

/** The footer's registered-company line, or null while the company number is missing. */
export const companyReg = (): string | null =>
  contact.companyNumber
    ? `That AI Consultancy Ltd, registered in England & Wales, company no. ${contact.companyNumber}`
    : null;

/** Where the primary CTA points. Booking link if we have one, email if we don't. */
export const ctaHref = (): string =>
  contact.bookingUrl ?? `mailto:${contact.email}?subject=${encodeURIComponent('First call')}`;
