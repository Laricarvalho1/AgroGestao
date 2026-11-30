import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuth, type AuthPayload } from "@/lib/auth";
import { UserRole } from "@/modules/users/user.entity";
import { territoryErrorResponse } from "@/modules/territory/territory";

export const readTerritoryRoles: readonly UserRole[] = [
  "ADMIN",
  "FIELD_MANAGER",
  "OPERATOR",
];

export const writeTerritoryRoles: readonly UserRole[] = [
  "ADMIN",
  "FIELD_MANAGER",
];

export const deleteTerritoryRoles: readonly UserRole[] = ["ADMIN"];

export async function withRoleAccess(
  allowedRoles: readonly UserRole[],
  action: (auth: AuthPayload) => Promise<Response>,
): Promise<Response> {
  const auth = await getAuth();
  if (!auth) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }
  if (!allowedRoles.includes(auth.role)) {
    return NextResponse.json({ error: "Acesso negado" }, { status: 403 });
  }

  try {
    return await action(auth);
  } catch (error) {
    return territoryErrorResponse(error);
  }
}

export async function readJson<T extends z.ZodType>(
  request: Request,
  schema: T,
): Promise<
  | { ok: true; data: z.infer<T> }
  | { ok: false; response: Response }
> {
  let body: unknown;
  try {
    body = await request.json();
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Corpo da requisição não é um JSON válido" },
        { status: 400 },
      ),
    };
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Dados inválidos", details: parsed.error.flatten() },
        { status: 400 },
      ),
    };
  }
  return { ok: true, data: parsed.data };
}

export function validRouteId(id: string): boolean {
  return z.uuid().safeParse(id).success;
}
