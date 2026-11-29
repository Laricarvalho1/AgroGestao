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
  deleteProperty,
  getProperty,
  updateProperty,
  updatePropertySchema,
} from "@/modules/territory/territory";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_: Request, { params }: RouteContext): Promise<Response> {
  return withRoleAccess(readTerritoryRoles, async () => {
    const { id } = await params;
    if (!validRouteId(id)) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }
    return NextResponse.json(await getProperty(id));
  });
}

export async function PATCH(request: Request, { params }: RouteContext): Promise<Response> {
  return withRoleAccess(writeTerritoryRoles, async () => {
    const { id } = await params;
    if (!validRouteId(id)) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }
    const parsed = await readJson(request, updatePropertySchema);
    if (!parsed.ok) return parsed.response;
    return NextResponse.json(await updateProperty(id, parsed.data));
  });
}

export async function DELETE(_: Request, { params }: RouteContext): Promise<Response> {
  return withRoleAccess(deleteTerritoryRoles, async () => {
    const { id } = await params;
    if (!validRouteId(id)) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }
    await deleteProperty(id);
    return new Response(null, { status: 204 });
  });
}
