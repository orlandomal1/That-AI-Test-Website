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
