import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/auth";
import { prisma } from "@/lib/prisma";

const MAX_FILE_BYTES = 2 * 1024 * 1024;
const MAX_CONTENT_CHARS = 120_000;
const allowedExtensions = new Set(["txt", "md", "markdown", "csv", "json", "log", "html", "htm", "xml", "yaml", "yml"]);

function getExtension(name: string) {
  return name.toLowerCase().split(".").pop() || "";
}

async function currentUser() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return null;
  return prisma.user.findUnique({ where: { email: session.user.email } });
}

export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const documents = await prisma.document.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    select: { id: true, name: true, mimeType: true, size: true, createdAt: true },
  });

  return NextResponse.json({
    documents: documents.map((document) => ({ ...document, createdAt: document.createdAt.toISOString() })),
  });
}

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Sign in to upload documents." }, { status: 401 });

  const formData = await request.formData();
  const entry = formData.get("file");
  if (!(entry instanceof File)) return NextResponse.json({ error: "Choose a document to upload." }, { status: 400 });
  if (entry.size <= 0) return NextResponse.json({ error: "That file is empty." }, { status: 400 });
  if (entry.size > MAX_FILE_BYTES) return NextResponse.json({ error: "Documents must be 2 MB or smaller." }, { status: 413 });

  const extension = getExtension(entry.name);
  if (!allowedExtensions.has(extension) && !entry.type.startsWith("text/")) {
    return NextResponse.json({ error: "For now, upload a text document such as .txt, .md, .csv, or .json." }, { status: 415 });
  }

  const rawContent = new TextDecoder().decode(await entry.arrayBuffer()).replace(/\u0000/g, "").trim();
  if (!rawContent) return NextResponse.json({ error: "That document does not contain readable text." }, { status: 400 });

  const content = rawContent.slice(0, MAX_CONTENT_CHARS);
  const document = await prisma.document.create({
    data: {
      userId: user.id,
      name: entry.name.slice(0, 180),
      mimeType: entry.type || "text/plain",
      size: entry.size,
      content,
    },
    select: { id: true, name: true, mimeType: true, size: true, createdAt: true },
  });

  return NextResponse.json({ document: { ...document, createdAt: document.createdAt.toISOString() } }, { status: 201 });
}
