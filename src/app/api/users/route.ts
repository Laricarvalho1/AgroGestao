import { createUser, listUsers } from "@/db/queries";
import { getAuth } from "@/lib/auth";
import { RegisterUserDTO } from "@/modules/users/register-user.dto";
import { ResponseUserDTO } from "@/modules/users/response-user.dto";
import { User } from "@/modules/users/user.entity";
import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const createUserSchema = z.object({
  name: z.string().trim().min(1, "Nome é obrigatório").max(255),
  email: z.string().trim().email("E-mail inválido").max(255),
  password: z.string().min(8, "A senha deve ter no mínimo 8 caracteres"),
  role: z.enum(["ADMIN", "FIELD_MANAGER", "OPERATOR"], {
    message: "Perfil inválido",
  }),
});

export async function GET(): Promise<NextResponse> {
  const auth = await getAuth();
  if (!auth) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }
  if (auth.role !== "ADMIN") {
    return NextResponse.json({ error: "Acesso negado" }, { status: 403 });
  }

  const rows = await listUsers();
  const users = rows
    .map((row) => User.fromDB(row))
    .filter((user): user is User => user !== null)
    .map((user) => ResponseUserDTO.fromUser(user));

  return NextResponse.json(users, { status: 200 });
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const auth = await getAuth();
  if (!auth) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }
  if (auth.role !== "ADMIN") {
    return NextResponse.json({ error: "Acesso negado" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    return NextResponse.json({ error: "JSON malformado" }, { status: 400 });
  }

  const parsed = createUserSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? "Dados inválidos";
    return NextResponse.json(
      { error: firstIssue, details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const saltRounds = Number(process.env.SALT_ROUNDS);
  if (!Number.isInteger(saltRounds) || saltRounds < 4) {
    throw new Error("SALT_ROUNDS deve ser um inteiro maior ou igual a 4");
  }

  const { name, email, password, role } = parsed.data;
  const registration = new RegisterUserDTO(
    name,
    email.toLowerCase(),
    password,
    role,
  );
  const hashedPassword = await bcrypt.hash(password, saltRounds);

  let createdUserRow;
  try {
    createdUserRow = await createUser(registration, hashedPassword);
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
        { error: "E-mail já cadastrado" },
        { status: 409 },
      );
    }
    throw error;
  }

  const createdUser = User.fromDB(createdUserRow);
  if (!createdUser) {
    return NextResponse.json(
      { error: "Não foi possível criar o usuário" },
      { status: 500 },
    );
  }

  return NextResponse.json(ResponseUserDTO.fromUser(createdUser), { status: 201 });
}