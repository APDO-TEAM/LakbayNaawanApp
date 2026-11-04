import { prisma } from "@/lib/db/prisma"
import type { AuditAction, Prisma } from "@prisma/client"

interface WriteAuditParams {
  userId?: string
  action: AuditAction
  entity: string
  entityId?: string
  oldValues?: Record<string, unknown>
  newValues?: Record<string, unknown>
}

export async function writeAuditLog(params: WriteAuditParams) {
  return prisma.auditLog.create({
    data: {
      userId: params.userId,
      action: params.action,
      entity: params.entity,
      entityId: params.entityId,
      oldValues: params.oldValues as Prisma.InputJsonValue | undefined,
      newValues: params.newValues as Prisma.InputJsonValue | undefined,
    },
  })
}

/** The same entry written once, even when the action is retried after a dropped connection (#155). */
export async function writeAuditLogOnce(params: WriteAuditParams) {
  const done = await prisma.auditLog.findFirst({ where: { action: params.action, entity: params.entity, entityId: params.entityId }, select: { id: true } })
  if (!done) await writeAuditLog(params)
}
