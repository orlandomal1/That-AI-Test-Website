import { figures, type Figure, type FigureKey } from '../site.config';

/**
 * Build-time guards for the copy inside the five service figures.
 *
 * Prompt B: "Any number shown anywhere must come from the approval config." So figure copy may not
 * carry a digit of its own. assertNoBareNumbers() fails the build if one slips into a data file.
 */

/** Throws if text holds a digit. Numbers in figure copy must come from src/site.config.ts. */
export function assertNoBareNumbers(text: string, where: string): void {
  if (/\d/.test(text)) {
    throw new Error(
      `[figures] "${text}" in ${where} contains a number. Numbers shown in a figure must come ` +
        `from the approval config (src/site.config.ts), never from the data file.`,
    );
  }
}

export const figure = (key: FigureKey): Figure => figures[key];

const FIG = /\{fig:(\w+)\}/g;

/**
 * Replaces {fig:key} tokens with values from the approval config. The template around the tokens
 * may carry no digit of its own, and an unknown key fails the build.
 */
export function fillFigures(text: string, where: string): string {
  assertNoBareNumbers(text.replace(FIG, ''), where);
  return text.replace(FIG, (_match, key: string) => {
    if (!(key in figures)) throw new Error(`[figures] Unknown figure {fig:${key}} in ${where}.`);
    return figures[key as FigureKey].value;
  });
}

const digitRuns = (text: string): string[] => text.match(/\d+/g) ?? [];

/**
 * For a demo whose data file holds its numbers as the design did (GeoScan, SocialFlow): every
 * number in the text the figure shows must be registered in the figures list under prefix, and
 * every figure registered under prefix must be shown. shown is that text, built by the same
 * helpers the browser uses. Fails the build on either mismatch.
 */
export function assertShownNumbersRegistered(shown: string[], prefix: string, where: string): void {
  const registered = (Object.keys(figures) as FigureKey[]).filter((k) => k.startsWith(prefix));
  const allowed = new Set(registered.flatMap((k) => digitRuns(figures[k].value)));
  for (const text of shown) {
    for (const run of digitRuns(text)) {
      if (!allowed.has(run)) {
        throw new Error(
          `[figures] "${text}" in ${where} shows ${run}, which no ${prefix}* figure in ` +
            `src/site.config.ts registers. Register it as illustrative, or remove it.`,
        );
      }
    }
  }
  const all = shown.join('\n');
  for (const k of registered) {
    if (!all.includes(figures[k].value)) {
      throw new Error(`[figures] ${k} ("${figures[k].value}") is registered but ${where} does not show it.`);
    }
  }
}
