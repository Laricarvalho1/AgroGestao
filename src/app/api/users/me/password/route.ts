import { getUserById, updateUser } from "@/db/queries";
import { getAuth } from "@/lib/auth";
import { User } from "@/modules/users/user.entity";
import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "A senha atual é obrigatória"),
    newPassword: z
      .string()
      .min(8, "A nova senha deve ter no mínimo 8 caracteres")
      .max(255),
    confirmPassword: z.string().min(1, "A confirmação de senha é obrigatória"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "A nova senha e a confirmação não coincidem",
    path: ["confirmPassword"],
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: "A nova senha deve ser diferente da senha atual",
    path: ["newPassword"],
  });

export async function PATCH(req: NextRequest): Promise<NextResponse> {
  const auth = await getAuth();
  if (!auth) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    return NextResponse.json({ error: "JSON malformado" }, { status: 400 });
  }

  const parsed = changePasswordSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? "Dados inválidos";
    return NextResponse.json(
      { error: firstIssue, details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const row = await getUserById(auth.id);
  const user = User.fromDB(row);
  if (!user) {
    return NextResponse.json({ error: "Usuário não encontrado" }, { status: 404 });
  }

  const currentPasswordValid = await user.comparePassword(
    parsed.data.currentPassword,
  );
  if (!currentPasswordValid) {
    return NextResponse.json(
      { error: "Senha atual incorreta." },
      { status: 400 },
    );
  }

  const saltRounds = Number(process.env.SALT_ROUNDS);
  if (!Number.isInteger(saltRounds) || saltRounds < 4) {
    throw new Error("SALT_ROUNDS deve ser um inteiro maior ou igual a 4");
  }

  const password_hash = await bcrypt.hash(parsed.data.newPassword, saltRounds);
  await updateUser(auth.id, { password_hash });

  return NextResponse.json(
    { message: "Senha atualizada com sucesso." },
    { status: 200 },
  );
}