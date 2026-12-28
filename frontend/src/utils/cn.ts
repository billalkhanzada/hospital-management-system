// Joins class names and skips empty ones.
export const cn = (...classes: (string | false | null | undefined)[]): string => classes.filter(Boolean).join(" ");
