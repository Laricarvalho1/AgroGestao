import { NextResponse } from "next/server";
import {
  deleteTerritoryRoles,
  readJson,
  readTerritoryRoles,
  validRouteId,
  withRoleAccess,
  writeTerritoryRoles,
} from "@/lib/api-access";
import {
  deleteHarvest,
  getHarvest,
  updateHarvest,
  updateHarvestSchema,
} from "@/modules/territory/territory";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_: Request, { params }: RouteContext): Promise<Response> {
  return withRoleAccess(readTerritoryRoles, async () => {
    const { id } = await params;
    if (!validRouteId(id)) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }
    return NextResponse.json(await getHarvest(id));
  });
}

export async function PATCH(request: Request, { params }: RouteContext): Promise<Response> {
  return withRoleAccess(writeTerritoryRoles, async (auth) => {
    const { id } = await params;
    if (!validRouteId(id)) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }
    const parsed = await readJson(request, updateHarvestSchema);
    if (!parsed.ok) return parsed.response;
    if (auth.role !== "ADMIN" && parsed.data.status === "CANCELED") {
      return NextResponse.json({ error: "Acesso negado" }, { status: 403 });
    }
    if (auth.role !== "ADMIN" && parsed.data.status === "IN_PROGRESS") {
      const current = await getHarvest(id);
      if (current.status === "COMPLETED") {
        return NextResponse.json({ error: "Acesso negado" }, { status: 403 });
      }
    }
    return NextResponse.json(await updateHarvest(id, parsed.data));
  });
}

export async function DELETE(_: Request, { params }: RouteContext): Promise<Response> {
  return withRoleAccess(deleteTerritoryRoles, async () => {
    const { id } = await params;
    if (!validRouteId(id)) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }
    await deleteHarvest(id);
    return new Response(null, { status: 204 });
  });
}
