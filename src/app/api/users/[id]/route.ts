import { getUserById, updateUser } from "@/db/queries";
import { validRouteId } from "@/lib/api-access";
import { getAuth } from "@/lib/auth";
import { ResponseUserDTO } from "@/modules/users/response-user.dto";
import { User } from "@/modules/users/user.entity";
import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

type RouteContext = {
  params: Promise<{ id: string }>;
};

const updateUserSchema = z.object({
  name: z.string().trim().min(1, "Nome é obrigatório").max(255),
  email: z.string().trim().email("E-mail inválido").max(255),
  role: z.enum(["ADMIN", "FIELD_MANAGER", "OPERATOR"], {
    message: "Perfil inválido",
  }),
  password: z
    .string()
    .optional()
    .refine((val) => !val || val.length >= 8, {
      message: "A nova senha deve ter no mínimo 8 caracteres",
    }),
});

export async function GET(
  _req: NextRequest,
  context: RouteContext,
): Promise<NextResponse> {
  const auth = await getAuth();
  if (!auth) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }
  if (auth.role !== "ADMIN") {
    return NextResponse.json({ error: "Acesso negado" }, { status: 403 });
  }

  const { id } = await context.params;
  if (!validRouteId(id)) {
    return NextResponse.json({ error: "ID de usuário inválido" }, { status: 400 });
  }

  const row = await getUserById(id);
  const user = User.fromDB(row);
  if (!user) {
    return NextResponse.json({ error: "Usuário não encontrado" }, { status: 404 });
  }

  return NextResponse.json(ResponseUserDTO.fromUser(user), { status: 200 });
}

export async function PUT(
  req: NextRequest,
  context: RouteContext,
): Promise<NextResponse> {
  const auth = await getAuth();
  if (!auth) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }
  if (auth.role !== "ADMIN") {
    return NextResponse.json({ error: "Acesso negado" }, { status: 403 });
  }

  const { id } = await context.params;
  if (!validRouteId(id)) {
    return NextResponse.json({ error: "ID de usuário inválido" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    return NextResponse.json({ error: "JSON malformado" }, { status: 400 });
  }

  const parsed = updateUserSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? "Dados inválidos";
    return NextResponse.json(
      { error: firstIssue, details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const { name, email, role, password } = parsed.data;

  if (auth.id === id && role !== "ADMIN") {
    return NextResponse.json(
      { error: "Você não pode remover seu próprio perfil de administrador." },
      { status: 400 },
    );
  }

  let password_hash: string | undefined;
  if (password && password.length > 0) {
    const saltRounds = Number(process.env.SALT_ROUNDS);
    if (!Number.isInteger(saltRounds) || saltRounds < 4) {
      throw new Error("SALT_ROUNDS deve ser um inteiro maior ou igual a 4");
    }
    password_hash = await bcrypt.hash(password, saltRounds);
  }

  let updatedUserRow;
  try {
    updatedUserRow = await updateUser(id, {
      name,
      email: email.toLowerCase(),
      role,
      ...(password_hash ? { password_hash } : {}),
    });
  } catch (error) {
    const databaseError =
      error instanceof Error && error.cause && typeof error.cause === "object"
        ? error.cause
        : error;
    if (
      databaseError &&
      typeof databaseError === "object" &&
      "code" in databaseError &&
      databaseError.code === "23505"
    ) {
      return NextResponse.json(
        { error: "Já existe outro usuário cadastrado com este e-mail." },
        { status: 409 },
      );
    }
    throw error;
  }

  const updatedUser = User.fromDB(updatedUserRow);
  if (!updatedUser) {
    return NextResponse.json({ error: "Usuário não encontrado" }, { status: 404 });
  }

  return NextResponse.json(ResponseUserDTO.fromUser(updatedUser), { status: 200 });
}