// How money reads (PRIN-VOICE-02): what something cost with two decimals, and what a million tokens cost with as many as that price has, two at
// least. What is below a cent is said in words, where it is said.

const COST = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const PRICE = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 12 });
/** What something cost, in dollars: "$1.24". */
export const formatCost = (dollars: number): string => COST.format(dollars);
/** What a million tokens cost, in dollars: "$2.00", "$0.025". */
export const formatPrice = (dollars: number): string => PRICE.format(dollars);
/** Whether an amount is one that two decimals would show as nothing. */
export const underCent = (dollars: number): boolean => dollars < 0.01;
