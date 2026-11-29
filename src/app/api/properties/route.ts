import { NextResponse } from "next/server";
import {
  readJson,
  readTerritoryRoles,
  withRoleAccess,
  writeTerritoryRoles,
} from "@/lib/api-access";
import {
  createProperty,
  createPropertySchema,
  listProperties,
} from "@/modules/territory/territory";

export async function GET(): Promise<Response> {
  return withRoleAccess(readTerritoryRoles, async () =>
    NextResponse.json(await listProperties()),
  );
}

export async function POST(request: Request): Promise<Response> {
  return withRoleAccess(writeTerritoryRoles, async () => {
    const parsed = await readJson(request, createPropertySchema);
    if (!parsed.ok) return parsed.response;
    return NextResponse.json(await createProperty(parsed.data), { status: 201 });
  });
}
