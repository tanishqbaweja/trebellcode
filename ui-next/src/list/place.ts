// Where a list's view is, as the virtual list reports it and the store keeps it for a thread the person left (CONV-SCROLL-04): at the end
// of its rows, or on the row at its top, this far into it. A place kept by its row's key and the distance into it does not move when rows
// are added above or below meanwhile.

/** Where the view is: at the end of the rows, or on the row at its top, this far (px) into it. */
export type ViewPlace = { readonly end: true } | { readonly end: false; readonly key: string; readonly into: number };

export const AT_END: ViewPlace = Object.freeze({ end: true });
