import { getUserByEmail } from "@/db/queries";
import { User } from "@/modules/users/user.entity";
import { NextRequest, NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import { cookies } from "next/headers";
import { ResponseUserDTO } from "@/modules/users/response-user.dto";
import { getJwtSecret } from "@/lib/auth";
import { z } from "zod";

const loginSchema = z.object({
  user: z.object({
    email: z.string().trim().email().max(255),
    password: z.string().min(1),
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

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Credenciais inválidas" },
      { status: 400 },
    );
  }

  const loginInput = parsed.data.user;
  const user = User.fromDB(await getUserByEmail(loginInput.email.toLowerCase()));
  if (!user) {
    return NextResponse.json({ error: "E-mail ou senha inválidos" }, { status: 401 });
  }

  const passwordMatches = await user.comparePassword(loginInput.password);
  if (!passwordMatches) {
    return NextResponse.json({ error: "E-mail ou senha inválidos" }, { status: 401 });
  }

  if (!user.isActive()) {
    return NextResponse.json(
      { error: "Conta inativa. Entre em contato com o administrador." },
      { status: 403 },
    );
  }

  const responseUser = ResponseUserDTO.fromUser(user);
  const token = jwt.sign(
    {
      id: responseUser.id,
      name: responseUser.name,
      email: responseUser.email,
      role: responseUser.role,
    },
    getJwtSecret(),
    { expiresIn: "7d" },
  );
  const cookieStore = await cookies();
  cookieStore.set("auth-token", token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 7 * 24 * 60 * 60,
  });

  return NextResponse.json({ user: responseUser });
}
