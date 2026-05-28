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
