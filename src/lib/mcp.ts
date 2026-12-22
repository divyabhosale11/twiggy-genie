import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { User } from "@prisma/client";
import { TOOLS, execute, toErrorPayload } from "./tools";

// One server instance per request, bound to the authenticated user (stateless Streamable HTTP).
export function buildServer(user: User) {
  const server = new McpServer({ name: "twiggy-mcp", version: "1.0.0" });
  for (const t of TOOLS) {
    server.registerTool(
      t.name,
      { title: t.title, description: t.description, inputSchema: t.input, outputSchema: t.output } as any,
      (async (args: unknown) => {
        try {
          const data = await execute(t.name, user, args);
          return { content: [{ type: "text" as const, text: JSON.stringify(data) }], structuredContent: data as Record<string, unknown> };
        } catch (e) {
          return { isError: true, content: [{ type: "text" as const, text: JSON.stringify(toErrorPayload(e)) }] };
        }
      }) as any,
    );
  }
  return server;
}
