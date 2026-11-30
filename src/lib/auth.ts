import jwt from "jsonwebtoken";
import { cookies } from "next/headers";
import { UserRole } from "@/modules/users/user.entity";

export interface AuthPayload {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET não configurada");
  return secret;
}

function isAuthPayload(value: string | jwt.JwtPayload): value is jwt.JwtPayload & AuthPayload {
  if (typeof value !== "object" || value === null) return false;
  return (
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    typeof value.email === "string" &&
    (value.role === "ADMIN" ||
      value.role === "FIELD_MANAGER" ||
      value.role === "OPERATOR")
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
    return {
      id: decoded.id,
      name: decoded.name,
      email: decoded.email,
      role: decoded.role,
    };
  } catch {
    return null;
  }
}

export async function requireAdmin(): Promise<AuthPayload | null> {
  const auth = await getAuth();
  return auth?.role === "ADMIN" ? auth : null;
}

export function hasRole(
  role: UserRole,
  ...allowedRoles: [UserRole, ...UserRole[]]
): boolean {
  return allowedRoles.includes(role);
}