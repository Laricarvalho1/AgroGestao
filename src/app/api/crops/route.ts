import { NextResponse } from "next/server";
import {
  readJson,
  readTerritoryRoles,
  withRoleAccess,
  writeTerritoryRoles,
} from "@/lib/api-access";
import {
  createCrop,
  createCropSchema,
  listCrops,
} from "@/modules/territory/territory";

export async function GET(): Promise<Response> {
  return withRoleAccess(readTerritoryRoles, async () =>
    NextResponse.json(await listCrops()),
  );
}

export async function POST(request: Request): Promise<Response> {
  return withRoleAccess(writeTerritoryRoles, async () => {
    const parsed = await readJson(request, createCropSchema);
    if (!parsed.ok) return parsed.response;
    return NextResponse.json(await createCrop(parsed.data), { status: 201 });
  });
}
