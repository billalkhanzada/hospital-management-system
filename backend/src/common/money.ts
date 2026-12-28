import { Prisma } from "../generated/prisma/client.js";

export const Decimal = Prisma.Decimal;
export type Decimal = Prisma.Decimal;

// Rounds half up to two decimals.
export const roundMoney = (value: Decimal): Decimal => value.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

export const sumMoney = (values: Decimal[]): Decimal => values.reduce((total, value) => total.plus(value), new Decimal(0));

// Formats an amount for the API, always with two decimals.
export const toMoney = (value: Decimal | null | undefined): string => (value ?? new Decimal(0)).toFixed(2);
