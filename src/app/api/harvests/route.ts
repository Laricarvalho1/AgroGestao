import { NextResponse } from "next/server";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { desc } from "drizzle-orm";

export async function GET() {
  try {
    const harvests = await db
      .select()
      .from(schema.harvestsTable)
      .orderBy(desc(schema.harvestsTable.start_date));

    return NextResponse.json(harvests, { status: 200 });
  } catch (error) {
    console.error("Erro ao listar safras:", error);
    return NextResponse.json(
      { error: "Erro interno ao listar safras." },
      { status: 500 }
    );
  }
}