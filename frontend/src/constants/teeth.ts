const numbers = (quadrant: number, reversed: boolean): string[] => { const list = Array.from({ length: 8 }, (_, index) => `${quadrant}${index + 1}`); return reversed ? list.toReversed() : list; };

// Upper and lower rows as the dentist sees them, in FDI numbers.
export const JAWS = [["Upper teeth", [...numbers(1, true), ...numbers(2, false)]], ["Lower teeth", [...numbers(4, true), ...numbers(3, false)]]] as const;
