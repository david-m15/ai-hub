export const runtime = "nodejs";

export async function GET() {
    try {
        const res = await fetch("http://localhost:11434/api/tags");

        if (!res.ok) {
            const errText = await res.text();
            return Response.json(
                {
                    models: [],
                    error: "Ollama error: " + errText,
                },
                { status: 500 }
            );
        }

        const data = await res.json();

        // Ollama returns: { models: [{ name: "llama3.1", ... }] }
        const models =
            data.models?.map((m: any) => ({
                name: m.name,
            })) || [];

        return Response.json({
            models,
        });
    } catch (err: any) {
        return Response.json(
            {
                models: [],
                error: err.message || "Unknown error",
            },
            { status: 500 }
        );
    }
}