import * as Yup from "yup";

export type Page<T> = { items: T[]; total: number; page: number; pageSize: number };

export const pageFields = {
  page: Yup.number().integer().min(1).default(1),
  pageSize: Yup.number().integer().min(1).max(100).default(20),
};

// Converts page numbers into Prisma skip and take values.
export const toSkipTake = (query: { page: number; pageSize: number }) => ({
  skip: (query.page - 1) * query.pageSize,
  take: query.pageSize,
});

// Combines rows and their total into one page response.
export const toPage = <T>(items: T[], total: number, query: { page: number; pageSize: number }): Page<T> => ({
  items, total, page: query.page, pageSize: query.pageSize,
});
