import { createUser } from "@/db/queries";
import { RegisterUserDTO } from "@/modules/users/register-user.dto";
import { ResponseUserDTO } from "@/modules/users/response-user.dto";
import { User } from "@/modules/users/user.entity";
import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const registerSchema = z.object({
  user: z.object({
    name: z.string().trim().min(1).max(255),
    email: z.string().trim().email().max(255),
    password: z.string().min(8),
  }),
});

export async function POST(req: NextRequest): Promise<NextResponse> {
  let body: unknown;
  try {
    body = await req.json();
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    return NextResponse.json({ error: "JSON malformado" }, { status: 400 });
  }

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Dados inválidos", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const saltRounds = Number(process.env.SALT_ROUNDS);
  if (!Number.isInteger(saltRounds) || saltRounds < 4) {
    throw new Error("SALT_ROUNDS deve ser um inteiro maior ou igual a 4");
  }

  const userInput = parsed.data.user;
  const registration = new RegisterUserDTO(
    userInput.name,
    userInput.email.toLowerCase(),
    userInput.password,
    "OPERATOR",
  );
  const hashedPassword = await bcrypt.hash(userInput.password, saltRounds);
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

  const responseUser = ResponseUserDTO.fromUser(createdUser);

  return NextResponse.json(responseUser, { status: 201 });
}
