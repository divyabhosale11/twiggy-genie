import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { userFromRequest } from "@/lib/auth";
import { buildServer } from "@/lib/mcp";

export const maxDuration = 60;

// Remote MCP endpoint (Streamable HTTP). Every request must carry `Authorization: Bearer <token>`.
async function handle(req: Request) {
  const user = await userFromRequest(req);
  if (!user)
    return new Response(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32001, message: "Unauthorized: send 'Authorization: Bearer <token>'" } }), {
      status: 401, headers: { "content-type": "application/json", "www-authenticate": 'Bearer realm="twiggy"' },
    });
  const server = buildServer(user);
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await server.connect(transport);
  return transport.handleRequest(req);
}
export { handle as GET, handle as POST, handle as DELETE };
