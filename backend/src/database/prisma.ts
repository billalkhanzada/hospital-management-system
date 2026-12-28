import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { env } from "../config/env.js";
import { Prisma, PrismaClient } from "../generated/prisma/client.js";

// Builds driver options from DATABASE_URL.
const connectionOptions = () => {
  const url = new URL(env.DATABASE_URL);
  return {
    host: url.hostname,
    port: Number(url.port || 3306),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: url.pathname.slice(1),
    connectionLimit: 10,
    // MySQL 8 default auth needs the server key when TLS is off.
    allowPublicKeyRetrieval: true,
  };
};

export const prisma = new PrismaClient({ adapter: new PrismaMariaDb(connectionOptions()) });

export type Db = PrismaClient | Prisma.TransactionClient;

// Runs steps in one transaction that always reads the latest committed rows.
export const inTransaction = <T>(work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> =>
  prisma.$transaction(work, {
    isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
    timeout: 15_000,
    maxWait: 10_000,
  });
