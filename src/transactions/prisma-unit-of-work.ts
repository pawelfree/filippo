import type { Prisma } from '@prisma/client';
import type { UnitOfWork } from './unit-of-work';

const contexts = new WeakMap<UnitOfWork, Prisma.TransactionClient>();
const units = new WeakMap<Prisma.TransactionClient, UnitOfWork>();
export function prismaUnitOfWork(tx: Prisma.TransactionClient): UnitOfWork {
  const existing = units.get(tx);
  if (existing) return existing;
  const context = Object.freeze({}) as UnitOfWork;
  contexts.set(context, tx);
  units.set(tx, context);
  return context;
}
export function prismaTransaction(context: UnitOfWork): Prisma.TransactionClient {
  const tx = contexts.get(context);
  if (!tx) throw new Error('Nieobsługiwany kontekst transakcji.');
  return tx;
}
