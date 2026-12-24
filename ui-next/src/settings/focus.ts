/** Gives the keyboard to a row's control, for a button in the row that goes as it is pressed: the keyboard never falls to the page (KEYS-RETURN-01). */
export const focusControl = (within: Element | null | undefined): void =>
  (within?.querySelector<HTMLElement>('[data-tb="harness.row"], [data-tb="settings.control"]') ?? within?.querySelector<HTMLElement>("button, input, textarea"))?.focus({ preventScroll: true });
