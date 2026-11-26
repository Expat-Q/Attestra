import { NextRequest, NextResponse } from "next/server";
import { getCollections } from "@/lib/db/mongodb";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!id) {
    return NextResponse.json(
      { code: "INVALID_INPUT", message: "Report ID is required." },
      { status: 400 }
    );
  }

  const collections = await getCollections();
  if (!collections) {
    return NextResponse.json(
      {
        code: "INTEGRATION_NOT_CONFIGURED",
        message: "MongoDB connection is not configured (MONGODB_URI missing).",
        missingEnv: ["MONGODB_URI"],
      },
      { status: 501 }
    );
  }

  const report = await collections.reports.findOne(
    { id },
    { projection: { _id: 0 } }
  );

  if (!report) {
    return NextResponse.json(
      {
        code: "NOT_FOUND",
        message: `Report ${id} was not found.`,
      },
      { status: 404 }
    );
  }

  return NextResponse.json({ report });
}
