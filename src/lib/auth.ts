import jwt from "jsonwebtoken";
import { cookies } from "next/headers";
import { getUserById } from "@/db/queries";
import { UserRole } from "@/modules/users/user.entity";

export interface AuthPayload {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET não está definido no ambiente.");
  }
  return secret;
}

function isAuthPayload(payload: unknown): payload is AuthPayload {
  if (!payload || typeof payload !== "object") return false;
  const data = payload as Record<string, unknown>;
  return (
    typeof data.id === "string" &&
    typeof data.name === "string" &&
    typeof data.email === "string" &&
    (data.role === "ADMIN" ||
      data.role === "FIELD_MANAGER" ||
      data.role === "OPERATOR")
  );
}

export async function getAuth(): Promise<AuthPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get("auth-token")?.value;
  if (!token) return null;

  const secret = getJwtSecret();

  try {
    const decoded = jwt.verify(token, secret);
    if (!isAuthPayload(decoded)) return null;

    const dbUser = await getUserById(decoded.id);
    if (!dbUser || !dbUser.active) return null;

    return {
      id: dbUser.id,
      name: dbUser.name,
      email: dbUser.email,
      role: dbUser.role,
    };
  } catch (error) {
    console.error("Erro ao validar sessão em getAuth:", error);
    return null;
  }
}