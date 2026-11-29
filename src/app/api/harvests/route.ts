import { NextResponse } from "next/server";
import {
  readJson,
  readTerritoryRoles,
  withRoleAccess,
  writeTerritoryRoles,
} from "@/lib/api-access";
import {
  createHarvest,
  createHarvestSchema,
  listHarvests,
} from "@/modules/territory/territory";

export async function GET(): Promise<Response> {
  return withRoleAccess(readTerritoryRoles, async () =>
    NextResponse.json(await listHarvests()),
  );
}

export async function POST(request: Request): Promise<Response> {
  return withRoleAccess(writeTerritoryRoles, async () => {
    const parsed = await readJson(request, createHarvestSchema);
    if (!parsed.ok) return parsed.response;
    return NextResponse.json(await createHarvest(parsed.data), { status: 201 });
  });
}
