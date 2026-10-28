import { prisma } from "../src/lib/db"
import { PERMISSIONS, permissionsForRole } from "../src/lib/permissions"

async function main() {
  for (const [key, description] of PERMISSIONS) {
    await prisma.permission.upsert({ where: { key }, update: { description }, create: { key, description } })
  }
  const permissions = await prisma.permission.findMany()
  const byKey = new Map(permissions.map((item) => [item.key, item.id]))
  const roles = await prisma.role.findMany()
  for (const role of roles) {
    for (const key of permissionsForRole(role.key)) {
      const permissionId = byKey.get(key)
      if (!permissionId) continue
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId } },
        update: {},
        create: { roleId: role.id, permissionId },
      })
    }
  }
  await prisma.decision.upsert({
    where: { code: "D14" },
    update: {},
    create: {
      code: "D14",
      topic: "Field controller connection",
      status: "PENDING",
      proposedDefault: "No live points until a gateway is approved. Equipment, alarms, maintenance, meters, and inspections are operator records.",
      owner: "TLT IT",
      notes: "Recorded when the building-systems registers were added. This is not an approval, and it does not connect a controller.",
    },
  })
  console.log("Building-system permissions are in place.")
}

main().finally(() => prisma.$disconnect())
