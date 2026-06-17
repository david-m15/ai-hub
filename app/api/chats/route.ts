import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "../auth/[...nextauth]/route";

export async function GET() {
    try {
        const session = await getServerSession(authOptions);

        if (!session?.user?.email) {
            return new Response("Unauthorized", { status: 401 });
        }

        const user = await prisma.user.findUnique({
            where: { email: session.user.email },
        });

        if (!user) {
            return new Response("User not found", { status: 404 });
        }

        const chats = await prisma.chat.findMany({
            where: { userId: user.id },
            orderBy: { createdAt: "desc" },
            include: {
                messages: true,
            },
        });

        return Response.json({ chats });
    } catch (err: any) {
        return new Response("Error: " + err.message, { status: 500 });
    }
}