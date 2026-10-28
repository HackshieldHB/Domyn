import type { AlarmSeverity, AssetCondition, InspectionResult, MeterKind, PlantSystem } from "@prisma/client"
import { prisma } from "@/lib/db"
import { writeAudit } from "@/lib/audit"
import { AppError } from "@/lib/errors"
import { hasPermission, type Actor } from "@/lib/permissions"
import { accessibleBuildingWhere, accessibleLocationFilter, assertBuildingAccess, assertLocationAccess } from "@/lib/scope"

const NOTICE = "These are records entered by the building team. No field controller, fire panel, or camera stream is connected."

function gate(actor: Actor, permission: string) {
  if (!hasPermission(actor, permission)) throw new AppError(403, "FORBIDDEN", "You do not have access to this action.")
}

export async function listPlant(actor: Actor) {
  gate(actor, "plant.view")
  const assets = await prisma.plantAsset.findMany({
    where: { building: await accessibleBuildingWhere(actor) },
    include: { building: true, location: true },
    orderBy: [{ system: "asc" }, { code: "asc" }],
  })
  return {
    notice: NOTICE,
    items: assets.map((asset) => ({
      id: asset.id,
      code: asset.code,
      name: asset.name,
      system: asset.system,
      condition: asset.condition,
      areaNote: asset.areaNote,
      notes: asset.notes,
      active: asset.active,
      buildingId: asset.buildingId,
      buildingName: asset.building.name,
      locationId: asset.locationId,
      locationName: asset.location?.name ?? null,
    })),
  }
}

export async function savePlant(
  actor: Actor,
  input: { buildingId: string; locationId?: string | null; code: string; name: string; system: PlantSystem; condition: AssetCondition; areaNote?: string | null; notes?: string | null },
  requestId?: string,
) {
  gate(actor, "plant.manage")
  await assertBuildingAccess(actor, input.buildingId)
  if (input.locationId) await assertLocationAccess(actor, input.locationId)
  const asset = await prisma.plantAsset.create({
    data: {
      buildingId: input.buildingId,
      locationId: input.locationId || null,
      code: input.code.trim(),
      name: input.name.trim(),
      system: input.system,
      condition: input.condition,
      areaNote: input.areaNote?.trim() || null,
      notes: input.notes?.trim() || null,
    },
  })
  await writeAudit({ actorId: actor.id, action: "plant.create", entityType: "PlantAsset", entityId: asset.id, after: { code: asset.code, system: asset.system }, requestId })
  return asset.id
}

export async function listAlarms(actor: Actor) {
  gate(actor, "alarms.view")
  const rows = await prisma.buildingAlarm.findMany({
    where: { building: await accessibleBuildingWhere(actor) },
    include: { building: true, asset: true, acknowledgedBy: true },
    orderBy: { raisedAt: "desc" },
    take: 100,
  })
  return {
    notice: NOTICE,
    items: rows.map((row) => ({
      id: row.id,
      buildingName: row.building.name,
      assetName: row.asset ? `${row.asset.code} ${row.asset.name}` : null,
      severity: row.severity,
      message: row.message,
      source: row.source,
      raisedAt: row.raisedAt.toISOString(),
      acknowledgedAt: row.acknowledgedAt?.toISOString() ?? null,
      acknowledgedBy: row.acknowledgedBy?.name ?? null,
      clearedAt: row.clearedAt?.toISOString() ?? null,
    })),
  }
}

export async function raiseAlarm(actor: Actor, input: { buildingId: string; assetId?: string | null; severity: AlarmSeverity; message: string }, requestId?: string) {
  gate(actor, "alarms.manage")
  await assertBuildingAccess(actor, input.buildingId)
  if (input.assetId) {
    const asset = await prisma.plantAsset.findFirst({ where: { id: input.assetId, buildingId: input.buildingId } })
    if (!asset) throw new AppError(400, "VALIDATION", "That equipment is not in this building.")
  }
  const alarm = await prisma.buildingAlarm.create({
    data: { buildingId: input.buildingId, assetId: input.assetId || null, severity: input.severity, message: input.message.trim(), source: "MANUAL" },
  })
  await writeAudit({ actorId: actor.id, action: "alarm.raise", entityType: "BuildingAlarm", entityId: alarm.id, after: { severity: alarm.severity, source: "MANUAL" }, requestId })
  return alarm.id
}

export async function acknowledgeAlarm(actor: Actor, id: string, requestId?: string) {
  gate(actor, "alarms.manage")
  const alarm = await prisma.buildingAlarm.findUnique({ where: { id } })
  if (!alarm) throw new AppError(404, "NOT_FOUND", "Alarm not found.")
  await assertBuildingAccess(actor, alarm.buildingId)
  if (alarm.clearedAt) throw new AppError(400, "VALIDATION", "This alarm is already cleared.")
  if (alarm.acknowledgedAt) return id
  await prisma.buildingAlarm.update({ where: { id }, data: { acknowledgedAt: new Date(), acknowledgedById: actor.id } })
  await writeAudit({ actorId: actor.id, action: "alarm.acknowledge", entityType: "BuildingAlarm", entityId: id, requestId })
  return id
}

export async function clearAlarm(actor: Actor, id: string, requestId?: string) {
  gate(actor, "alarms.manage")
  const alarm = await prisma.buildingAlarm.findUnique({ where: { id } })
  if (!alarm) throw new AppError(404, "NOT_FOUND", "Alarm not found.")
  await assertBuildingAccess(actor, alarm.buildingId)
  if (alarm.clearedAt) return id
  await prisma.buildingAlarm.update({
    where: { id },
    data: { clearedAt: new Date(), clearedById: actor.id, acknowledgedAt: alarm.acknowledgedAt ?? new Date(), acknowledgedById: alarm.acknowledgedById ?? actor.id },
  })
  await writeAudit({ actorId: actor.id, action: "alarm.clear", entityType: "BuildingAlarm", entityId: id, requestId })
  return id
}

export async function listMaintenance(actor: Actor) {
  gate(actor, "maintenance.view")
  const building = await accessibleBuildingWhere(actor)
  const [plans, tasks] = await Promise.all([
    prisma.maintenancePlan.findMany({ where: { asset: { building } }, include: { asset: { include: { building: true } } }, orderBy: { nextDue: "asc" } }),
    prisma.maintenanceTask.findMany({ where: { asset: { building } }, include: { asset: true }, orderBy: { dueOn: "asc" }, take: 100 }),
  ])
  return {
    notice: NOTICE,
    plans: plans.map((plan) => ({ id: plan.id, title: plan.title, everyDays: plan.everyDays, nextDue: plan.nextDue.toISOString().slice(0, 10), active: plan.active, asset: `${plan.asset.code} ${plan.asset.name}`, buildingName: plan.asset.building.name })),
    tasks: tasks.map((task) => ({ id: task.id, title: task.title, state: task.state, dueOn: task.dueOn.toISOString().slice(0, 10), asset: `${task.asset.code} ${task.asset.name}`, completedAt: task.completedAt?.toISOString() ?? null })),
  }
}

export async function saveMaintenancePlan(actor: Actor, input: { assetId: string; title: string; everyDays: number; nextDue: string; notes?: string | null }, requestId?: string) {
  gate(actor, "maintenance.manage")
  const asset = await prisma.plantAsset.findUnique({ where: { id: input.assetId } })
  if (!asset) throw new AppError(404, "NOT_FOUND", "Equipment not found.")
  await assertBuildingAccess(actor, asset.buildingId)
  if (input.everyDays < 1) throw new AppError(400, "VALIDATION", "Interval must be at least one day.")
  const plan = await prisma.maintenancePlan.create({
    data: { assetId: asset.id, title: input.title.trim(), everyDays: input.everyDays, nextDue: new Date(`${input.nextDue}T00:00:00.000Z`), notes: input.notes?.trim() || null },
  })
  await writeAudit({ actorId: actor.id, action: "maintenance.plan", entityType: "MaintenancePlan", entityId: plan.id, after: { everyDays: plan.everyDays }, requestId })
  return plan.id
}

export async function saveMaintenanceTask(actor: Actor, input: { assetId: string; title: string; dueOn: string }, requestId?: string) {
  gate(actor, "maintenance.manage")
  const asset = await prisma.plantAsset.findUnique({ where: { id: input.assetId } })
  if (!asset) throw new AppError(404, "NOT_FOUND", "Equipment not found.")
  await assertBuildingAccess(actor, asset.buildingId)
  const task = await prisma.maintenanceTask.create({
    data: { assetId: asset.id, title: input.title.trim(), dueOn: new Date(`${input.dueOn}T00:00:00.000Z`) },
  })
  await writeAudit({ actorId: actor.id, action: "maintenance.task", entityType: "MaintenanceTask", entityId: task.id, requestId })
  return task.id
}

export async function completeMaintenanceTask(actor: Actor, id: string, requestId?: string) {
  gate(actor, "maintenance.manage")
  const task = await prisma.maintenanceTask.findUnique({ where: { id }, include: { asset: true, plan: true } })
  if (!task) throw new AppError(404, "NOT_FOUND", "Task not found.")
  await assertBuildingAccess(actor, task.asset.buildingId)
  if (task.state === "DONE") return id
  await prisma.maintenanceTask.update({ where: { id }, data: { state: "DONE", completedAt: new Date(), closedById: actor.id } })
  if (task.plan && task.plan.active) {
    const next = new Date(task.plan.nextDue)
    next.setUTCDate(next.getUTCDate() + task.plan.everyDays)
    await prisma.maintenancePlan.update({ where: { id: task.plan.id }, data: { nextDue: next } })
  }
  await writeAudit({ actorId: actor.id, action: "maintenance.complete", entityType: "MaintenanceTask", entityId: id, requestId })
  return id
}

export async function listMeters(actor: Actor) {
  gate(actor, "meters.view")
  const meters = await prisma.utilityMeter.findMany({
    where: { building: await accessibleBuildingWhere(actor) },
    include: { building: true, readings: { orderBy: { readAt: "desc" }, take: 1 } },
    orderBy: { code: "asc" },
  })
  return {
    notice: NOTICE,
    items: meters.map((meter) => ({
      id: meter.id,
      code: meter.code,
      name: meter.name,
      kind: meter.kind,
      unit: meter.unit,
      buildingName: meter.building.name,
      latest: meter.readings[0] ? { value: meter.readings[0].value, readAt: meter.readings[0].readAt.toISOString() } : null,
    })),
  }
}

export async function saveMeter(actor: Actor, input: { buildingId: string; code: string; name: string; kind: MeterKind; unit: string }, requestId?: string) {
  gate(actor, "meters.manage")
  await assertBuildingAccess(actor, input.buildingId)
  const meter = await prisma.utilityMeter.create({
    data: { buildingId: input.buildingId, code: input.code.trim(), name: input.name.trim(), kind: input.kind, unit: input.unit.trim() },
  })
  await writeAudit({ actorId: actor.id, action: "meter.create", entityType: "UtilityMeter", entityId: meter.id, after: { kind: meter.kind, unit: meter.unit }, requestId })
  return meter.id
}

export async function saveReading(actor: Actor, input: { meterId: string; value: number; readAt: string; note?: string | null }, requestId?: string) {
  gate(actor, "meters.manage")
  const meter = await prisma.utilityMeter.findUnique({ where: { id: input.meterId } })
  if (!meter) throw new AppError(404, "NOT_FOUND", "Meter not found.")
  await assertBuildingAccess(actor, meter.buildingId)
  if (!Number.isFinite(input.value) || input.value < 0) throw new AppError(400, "VALIDATION", "Enter a reading of zero or more.")
  const reading = await prisma.meterReading.create({
    data: { meterId: meter.id, value: input.value, readAt: new Date(input.readAt), note: input.note?.trim() || null, recordedById: actor.id },
  })
  await writeAudit({ actorId: actor.id, action: "meter.reading", entityType: "MeterReading", entityId: reading.id, after: { value: input.value }, requestId })
  return reading.id
}

export async function listInspections(actor: Actor) {
  gate(actor, "inspections.view")
  const rows = await prisma.inspection.findMany({
    where: { location: await accessibleLocationFilter(actor) },
    include: { location: { include: { floor: { include: { building: true } } } }, inspector: true },
    orderBy: { inspectedAt: "desc" },
    take: 100,
  })
  return {
    notice: "An inspection records what a person saw. It is not a sensor reading and it is not proof of cleaning.",
    items: rows.map((row) => ({
      id: row.id,
      locationName: row.location.name,
      buildingName: row.location.floor.building.name,
      result: row.result,
      notes: row.notes,
      inspectedAt: row.inspectedAt.toISOString(),
      inspector: row.inspector?.name ?? null,
    })),
  }
}

export async function saveInspection(actor: Actor, input: { locationId: string; result: InspectionResult; notes: string; inspectedAt: string }, requestId?: string) {
  gate(actor, "inspections.manage")
  await assertLocationAccess(actor, input.locationId)
  const row = await prisma.inspection.create({
    data: { locationId: input.locationId, result: input.result, notes: input.notes.trim(), inspectedAt: new Date(input.inspectedAt), inspectorId: actor.id },
  })
  await writeAudit({ actorId: actor.id, action: "inspection.create", entityType: "Inspection", entityId: row.id, after: { result: row.result }, requestId })
  return row.id
}
