import type { Prisma } from "@prisma/client";

/** Coordinate workspace writes with the account's companion deletion transaction. */
export async function lockWorkspaceOwner(tx: Prisma.TransactionClient, userId: string, errors: { missing: () => Error; conflict: () => Error }) {
  const user = await tx.user.findUnique({ where: { id: userId }, select: { updatedAt: true } });
  if (!user) throw errors.missing();
  const locked = await tx.user.updateMany({ where: { id: userId, updatedAt: user.updatedAt }, data: { updatedAt: user.updatedAt } });
  if (locked.count !== 1) throw errors.conflict();
}
