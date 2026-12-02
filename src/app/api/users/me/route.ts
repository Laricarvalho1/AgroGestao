import { getUserById } from "@/db/queries";
import { getAuth } from "@/lib/auth";
import { ResponseUserDTO } from "@/modules/users/response-user.dto";
import { User } from "@/modules/users/user.entity";
import { NextResponse } from "next/server";

export async function GET(): Promise<NextResponse> {
  const auth = await getAuth();
  if (!auth) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const row = await getUserById(auth.id);
  const user = User.fromDB(row);
  if (!user) {
    return NextResponse.json({ error: "Usuário não encontrado" }, { status: 404 });
  }

  return NextResponse.json(ResponseUserDTO.fromUser(user), { status: 200 });
}