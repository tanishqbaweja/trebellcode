/** A share from 0 to 100 as the UI writes it, whole (PRIN-VOICE-02): 42%. */
export const formatPercent = (share: number): string => `${String(Math.round(share))}%`;
