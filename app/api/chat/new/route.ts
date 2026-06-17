import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "../../auth/[...nextauth]/route";

export async function POST() {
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

        const chat = await prisma.chat.create({
            data: {
                title: "New Chat",
                userId: user.id,
            },
            include: {
                messages: true,
            },
        });

        return Response.json({ chat });
    } catch (err: any) {
        return new Response("Error: " + err.message, { status: 500 });
    }
}