import { Decimal, roundMoney, sumMoney } from "../../common/money.js";
import type { InvoiceStatus } from "../../generated/prisma/enums.js";

export type InvoiceLine = { serviceId: string | null; description: string; quantity: number; unitPrice: Decimal; total: Decimal };

export const toLine = (serviceId: string | null, description: string, quantity: number, unitPrice: Decimal): InvoiceLine => ({
  serviceId, description, quantity, unitPrice, total: roundMoney(unitPrice.times(quantity)),
});

// Calculates totals. Tax applies after the discount.
export const calculateTotals = (lines: InvoiceLine[], discount: Decimal, taxRate: Decimal) => {
  const subtotal = sumMoney(lines.map((line) => line.total));
  const tax = roundMoney(subtotal.minus(discount).times(taxRate).dividedBy(100));
  return { subtotal, discount, taxRate, tax, total: subtotal.minus(discount).plus(tax) };
};

// Calculates the new balance and status after a payment or refund.
export const settle = (total: Decimal, paid: Decimal): { paid: Decimal; balance: Decimal; status: InvoiceStatus } => {
  const balance = total.minus(paid);
  if (balance.lessThanOrEqualTo(0)) return { paid, balance, status: "PAID" };
  return { paid, balance, status: paid.greaterThan(0) ? "PARTIALLY_PAID" : "ISSUED" };
};
