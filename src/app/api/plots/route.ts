import { NextResponse } from "next/server";
import {
  readJson,
  readTerritoryRoles,
  withRoleAccess,
  writeTerritoryRoles,
} from "@/lib/api-access";
import {
  createPlot,
  createPlotSchema,
  listPlots,
} from "@/modules/territory/territory";

export async function GET(): Promise<Response> {
  return withRoleAccess(readTerritoryRoles, async () =>
    NextResponse.json(await listPlots()),
  );
}

export async function POST(request: Request): Promise<Response> {
  return withRoleAccess(writeTerritoryRoles, async () => {
    const parsed = await readJson(request, createPlotSchema);
    if (!parsed.ok) return parsed.response;
    return NextResponse.json(await createPlot(parsed.data), { status: 201 });
  });
}
