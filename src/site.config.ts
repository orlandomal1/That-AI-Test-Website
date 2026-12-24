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
  | 'quote_purepadel_library'
  | 'screenshots_purepadel'
  | 'member_count_purepadel';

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
    // 'UK padel club chain', not 'padel club chain': the /work/image-library Sector row says
    // "a padel club chain with 13 clubs" beside the name, by design (confirmed 22 Dec 2026).
    descriptors: ['UK padel club chain', 'UK club chain', 'sport and leisure operator'],
    note: 'Approved 21 Dec 2026. Gates noindex on /work/purepadel, /work/image-library and /work/site-audit.',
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
  quote_purepadel_library: {
    approved: false,
    default: '',
    approvedValue: '',
    hideWhenUnapproved: true,
    note: 'Prompt D: the quote slot on the image library section. Until approved it shows a dashed "Client quote, shown once approved" box, never a quote.',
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
} as const satisfies Record<ApprovalKey, ApprovalEntry>;

/**
 * Every number a service figure shows (src/components: DashboardFlow, RunLog, OneOutput,
 * AppMockups, Blueprint, GeoScan, SocialFlow). Prompt B: "Any number shown anywhere must come
 * from the approval config." Figure copy refers to these as {fig:key}; src/lib/figures.ts fails
 * the build on any other digit. GeoScan and SocialFlow keep their numbers in their data files, as
 * the design did; assertShownNumbersRegistered() fails the build on any they show unregistered.
 *
 * confirmed: a real, publishable figure. illustrative: an example that shows the pattern; every
 * figure that shows one carries an "illustrative" or "example figure" label next to it. demo: a
 * property of a demo's own data (the image library's placeholder photo set), labelled as a demo.
 */
export type FigureKey =
  | 'quote_seconds'
  | 'runlog_clock_start'
  | 'runlog_records_example'
  | 'loyalty_stamps_total'
  | 'loyalty_stamps_earned'
  | 'audit_clubs'
  | 'audit_site_checks'
  | 'audit_quarterly_checks'
  | 'audit_first_checks'
  | 'audit_answered'
  | 'audit_walk_minutes'
  | 'audit_walk_checks'
  | 'audit_duration'
  | 'audit_area_managers'
  | 'audit_beeps'
  | 'audit_setup'
  | 'audit_timer_start'
  | 'audit_timer_stop'
  | 'followup_day_1'
  | 'followup_day_2'
  | 'followup_day_3'
  | 'library_photos'
  | 'library_folders'
  | 'library_files'
  | 'library_distinct'
  | 'library_cost_per_photo'
  | 'library_model_cost'
  | 'library_hosting'
  | 'library_live_day'
  | 'library_pilot_day'
  | 'library_indexed'
  | 'library_tag_categories'
  | 'library_demo_photos'
  | 'library_clubs'
  | 'geo_scale'
  | 'geo_questions_per_scan'
  | 'geo_share_chatgpt'
  | 'geo_share_gemini'
  | 'geo_share_perplexity'
  | 'geo_named_2_of_5'
  | 'geo_named_1_of_4'
  | 'geo_named_3_of_3'
  | 'geo_named_1_of_6'
  | 'geo_named_2_of_4'
  | 'geo_named_1st'
  | 'geo_hours_said'
  | 'geo_hours_site'
  | 'geo_card_year'
  | 'geo_visibility'
  | 'geo_authority'
  | 'geo_accuracy'
  | 'geo_sources'
  | 'geo_readiness'
  | 'geo_score'
  | 'geo_band'
  | 'geo_scan_1'
  | 'geo_league_1'
  | 'geo_league_2'
  | 'geo_league_you'
  | 'geo_league_4'
  | 'social_price'
  | 'social_from'
  | 'social_kids'
  | 'social_when'
  | 'social_photo_ratio'
  | 'social_photo_size'
  | 'social_ratio_wide'
  | 'social_ratio_instagram'
  | 'social_ratio_x'
  | 'social_ratio_gbp'
  | 'social_cap_facebook'
  | 'social_cap_instagram'
  | 'social_cap_x'
  | 'social_cap_linkedin'
  | 'social_cap_gbp'
  | 'social_tags_facebook'
  | 'social_tags_instagram';

export interface Figure {
  value: string;
  status: 'confirmed' | 'illustrative' | 'demo';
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
  audit_clubs: {
    value: 'nine',
    status: 'confirmed',
    note: 'Site audit app (Pure Padel, Part 5): clubs the app covers. /work/site-audit Sector row, intro, The client and the outcome strip; one-liner B ("nine-club"). Note library_clubs says 13 for the same chain.',
  },
  audit_site_checks: {
    value: '49',
    status: 'confirmed',
    note: 'Site audit app (Pure Padel): checks on the site checklist. The audit phone sub-line ("49 checks") and the /work/site-audit outcome strip.',
  },
  audit_quarterly_checks: {
    value: '81',
    status: 'confirmed',
    note: 'Site audit app (Pure Padel): quarterly checks, editable by the client in Excel. /work/site-audit outcome strip.',
  },
  audit_first_checks: {
    value: '47',
    status: 'confirmed',
    note: 'Site audit app (Pure Padel): the checklist count on the first audit (the 47-point checklist in Before, and the "of 47" in the outcome strip).',
  },
  audit_answered: {
    value: '20 of 47',
    status: 'confirmed',
    note: 'Site audit app (Pure Padel): checks answered from five minutes of voice on the first real audit, none wrong. /work/site-audit outcome strip.',
  },
  audit_walk_minutes: {
    value: 'five minutes',
    status: 'confirmed',
    note: 'Site audit app (Pure Padel): the talking on the first real walk-round. Outcome strip and After.',
  },
  audit_walk_checks: {
    value: 'twenty',
    status: 'confirmed',
    note: 'Site audit app (Pure Padel): checks answered by that talking ("twenty checks with no errors", After).',
  },
  audit_duration: {
    value: 'under four weeks',
    status: 'confirmed',
    note: 'Site audit app (Pure Padel): scoping call to live. Duration row, outcome strip, Under the hood, one-liner B.',
  },
  audit_area_managers: {
    value: 'two area managers',
    status: 'confirmed',
    note: 'Site audit app (Pure Padel): The client section.',
  },
  audit_beeps: {
    value: 'two beeps',
    status: 'confirmed',
    note: 'Site audit app (Pure Padel): the warning when the microphone is taken by a call. What we built.',
  },
  audit_setup: {
    value: 'zero per-user setup',
    status: 'confirmed',
    note: 'Site audit app (Pure Padel): outcome strip, "Zero per-user setup: new staff sign in with their work account and go." The client\'s own outcome line.',
  },
  audit_timer_start: {
    value: '04:40',
    status: 'illustrative',
    note: 'AuditPhone: where the recording timer starts counting when the phone comes on screen. A mockup, labelled "illustrative".',
  },
  audit_timer_stop: {
    value: '04:52',
    status: 'illustrative',
    note: 'AuditPhone: the recording timer at Stop, and the finished state the server renders. A mockup, labelled "illustrative".',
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
    value: '796',
    status: 'confirmed',
    note: 'Smart image library (Pure Padel): folders the photos sat in, exact count. The one folder figure: the Services copy, the case page and the demo all use it. (Prompt C said 800; 796 is the confirmed count.)',
  },
  library_files: {
    value: '12,011',
    status: 'confirmed',
    note: 'Image library section (Prompt D): files read.',
  },
  library_distinct: {
    value: '6,900',
    status: 'confirmed',
    note: 'Image library section (Prompt D): distinct photographs once duplicates were folded.',
  },
  library_cost_per_photo: {
    value: '<1p',
    status: 'confirmed',
    note: 'Image library stat tile. Confirmed 22 Dec 2026: about $70 of model cost across 8,366 photos, under a penny each.',
  },
  library_model_cost: {
    value: '$70',
    status: 'confirmed',
    note: 'Image library section (Prompt D): model cost for the whole library, about.',
  },
  library_hosting: {
    value: '£15',
    status: 'confirmed',
    note: 'Image library section (Prompt D): hosting a month, around.',
  },
  library_live_day: {
    value: '18',
    status: 'confirmed',
    note: 'Image library section (Prompt D): full library in use on this day.',
  },
  library_pilot_day: {
    value: '12',
    status: 'confirmed',
    note: 'Image library section (Prompt D): pilot demonstrated on this day.',
  },
  library_indexed: {
    value: '8,350',
    status: 'confirmed',
    note: 'Image library demo note (Prompt D): photos the real library searches, its count on 10 Dec 2026.',
  },
  library_tag_categories: {
    value: '30',
    status: 'confirmed',
    note: 'Image library section copy: "around 30 tag categories". Confirmed 22 Dec 2026: the live library has 31 categories; the demo file carries 26 of them.',
  },
  library_demo_photos: {
    value: '26',
    status: 'demo',
    note: 'Image library demo: placeholder photos in src/data/image-library.json. The build checks the count.',
  },
  library_clubs: {
    value: '13',
    status: 'confirmed',
    note: 'Pure Padel: clubs in the chain. The Sector row on /work/image-library. Confirmed 22 Dec 2026.',
  },
  geo_scale: {
    value: '0 to 100',
    status: 'illustrative',
    note: 'GeoScan (fictional garden centre): the score\'s scale.',
  },
  geo_questions_per_scan: {
    value: '30',
    status: 'illustrative',
    note: 'GeoScan (fictional garden centre): "30 questions a scan", the note under the question list.',
  },
  geo_share_chatgpt: {
    value: '80%',
    status: 'illustrative',
    note: 'GeoScan (fictional garden centre): engine card: ChatGPT\'s share of UK use.',
  },
  geo_share_gemini: {
    value: '10%',
    status: 'illustrative',
    note: 'GeoScan (fictional garden centre): engine card: Gemini\'s share.',
  },
  geo_share_perplexity: {
    value: '3%',
    status: 'illustrative',
    note: 'GeoScan (fictional garden centre): engine card: Perplexity\'s share.',
  },
  geo_named_2_of_5: {
    value: '2nd of 5',
    status: 'illustrative',
    note: 'GeoScan (fictional garden centre): engine answer: named 2nd of 5.',
  },
  geo_named_1_of_4: {
    value: '1st of 4',
    status: 'illustrative',
    note: 'GeoScan (fictional garden centre): engine answer: named 1st of 4.',
  },
  geo_named_3_of_3: {
    value: '3rd of 3',
    status: 'illustrative',
    note: 'GeoScan (fictional garden centre): engine answer: named 3rd of 3.',
  },
  geo_named_1_of_6: {
    value: '1st of 6',
    status: 'illustrative',
    note: 'GeoScan (fictional garden centre): engine answer: named 1st of 6.',
  },
  geo_named_2_of_4: {
    value: '2nd of 4',
    status: 'illustrative',
    note: 'GeoScan (fictional garden centre): engine answer: named 2nd of 4.',
  },
  geo_named_1st: {
    value: '1st',
    status: 'illustrative',
    note: 'GeoScan (fictional garden centre): engine answer: named 1st, the only business named.',
  },
  geo_hours_said: {
    value: '4pm',
    status: 'illustrative',
    note: 'GeoScan (fictional garden centre): the closing time the engines give.',
  },
  geo_hours_site: {
    value: '5pm',
    status: 'illustrative',
    note: 'GeoScan (fictional garden centre): the closing time the site gives.',
  },
  geo_card_year: {
    value: '2024',
    status: 'illustrative',
    note: 'GeoScan (fictional garden centre): fix list: the year the card machine arrived.',
  },
  geo_visibility: {
    value: '19 / 40',
    status: 'illustrative',
    note: 'GeoScan (fictional garden centre): score part: visibility, of its maximum (the agent\'s model).',
  },
  geo_authority: {
    value: '7 / 15',
    status: 'illustrative',
    note: 'GeoScan (fictional garden centre): score part: authority.',
  },
  geo_accuracy: {
    value: '9 / 15',
    status: 'illustrative',
    note: 'GeoScan (fictional garden centre): score part: accuracy.',
  },
  geo_sources: {
    value: '4 / 10',
    status: 'illustrative',
    note: 'GeoScan (fictional garden centre): score part: sources.',
  },
  geo_readiness: {
    value: '8 / 20',
    status: 'illustrative',
    note: 'GeoScan (fictional garden centre): score part: readiness.',
  },
  geo_score: {
    value: '47',
    status: 'illustrative',
    note: 'GeoScan (fictional garden centre): the score, and the second rescan.',
  },
  geo_band: {
    value: '40 to 60',
    status: 'illustrative',
    note: 'GeoScan (fictional garden centre): the score\'s band, contested.',
  },
  geo_scan_1: {
    value: '31',
    status: 'illustrative',
    note: 'GeoScan (fictional garden centre): the first rescan.',
  },
  geo_league_1: {
    value: '71%',
    status: 'illustrative',
    note: 'GeoScan (fictional garden centre): league table: first competitor.',
  },
  geo_league_2: {
    value: '58%',
    status: 'illustrative',
    note: 'GeoScan (fictional garden centre): league table: second competitor.',
  },
  geo_league_you: {
    value: '42%',
    status: 'illustrative',
    note: 'GeoScan (fictional garden centre): league table: the business.',
  },
  geo_league_4: {
    value: '33%',
    status: 'illustrative',
    note: 'GeoScan (fictional garden centre): league table: fourth competitor.',
  },
  social_price: {
    value: '£18',
    status: 'illustrative',
    note: 'SocialFlow (fictional pub group): the roast\'s price, two courses.',
  },
  social_from: {
    value: '5th',
    status: 'illustrative',
    note: 'SocialFlow (fictional pub group): the day the roast is back.',
  },
  social_kids: {
    value: '1pm',
    status: 'illustrative',
    note: 'SocialFlow (fictional pub group): kids eat free before this.',
  },
  social_when: {
    value: 'Sun 09:00',
    status: 'illustrative',
    note: 'SocialFlow (fictional pub group): the scheduled slot.',
  },
  social_photo_ratio: {
    value: '3:2',
    status: 'illustrative',
    note: 'SocialFlow (fictional pub group): the uploaded photo\'s aspect ratio.',
  },
  social_photo_size: {
    value: '4.1 MB',
    status: 'illustrative',
    note: 'SocialFlow (fictional pub group): the uploaded photo\'s size.',
  },
  social_ratio_wide: {
    value: '1.91:1',
    status: 'illustrative',
    note: 'SocialFlow (fictional pub group): Facebook and LinkedIn image ratio.',
  },
  social_ratio_instagram: {
    value: '4:5',
    status: 'illustrative',
    note: 'SocialFlow (fictional pub group): Instagram image ratio.',
  },
  social_ratio_x: {
    value: '16:9',
    status: 'illustrative',
    note: 'SocialFlow (fictional pub group): X image ratio.',
  },
  social_ratio_gbp: {
    value: '4:3',
    status: 'illustrative',
    note: 'SocialFlow (fictional pub group): Google Business Profile image ratio.',
  },
  social_cap_facebook: {
    value: '250 target',
    status: 'illustrative',
    note: 'SocialFlow (fictional pub group): Facebook caption length.',
  },
  social_cap_instagram: {
    value: '2,200 max',
    status: 'illustrative',
    note: 'SocialFlow (fictional pub group): Instagram caption cap.',
  },
  social_cap_x: {
    value: '280 max',
    status: 'illustrative',
    note: 'SocialFlow (fictional pub group): X caption cap.',
  },
  social_cap_linkedin: {
    value: '3,000 max',
    status: 'illustrative',
    note: 'SocialFlow (fictional pub group): LinkedIn caption cap.',
  },
  social_cap_gbp: {
    value: '1,500 max',
    status: 'illustrative',
    note: 'SocialFlow (fictional pub group): Google Business Profile caption cap.',
  },
  social_tags_facebook: {
    value: '1 to 3 hashtags',
    status: 'illustrative',
    note: 'SocialFlow (fictional pub group): Facebook hashtag range.',
  },
  social_tags_instagram: {
    value: '3 to 10 hashtags',
    status: 'illustrative',
    note: 'SocialFlow (fictional pub group): Instagram hashtag range.',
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
  '/work/image-library': 'client_purepadel',
  '/work/site-audit': 'client_purepadel',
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
  // The site audit is Pure Padel's voice-first audit app, never a website audit (Part 5)
  'website audit',
  'produced from a URL',
];

/**
 * How a forbidden term is matched, case-insensitively. A short term (four characters or fewer,
 * such as ROI) must stand as a whole word, so "croissant" does not trip it; a longer term matches
 * anywhere, so "referrals" still trips "referral". Used by the build guard and the leak test.
 */
export function forbiddenPattern(term: string): RegExp {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return term.length <= 4
    ? new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'iu')
    : new RegExp(escaped, 'iu');
}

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
