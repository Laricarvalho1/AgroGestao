import { NextResponse } from "next/server";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { asc } from "drizzle-orm";

export async function GET() {
  try {
    const properties = await db
      .select()
      .from(schema.propertiesTable)
      .orderBy(asc(schema.propertiesTable.name));

    return NextResponse.json(properties, { status: 200 });
  } catch (error) {
    console.error("Erro ao listar propriedades:", error);
    return NextResponse.json(
      { error: "Erro interno ao listar propriedades." },
      { status: 500 }
    );
  }
}