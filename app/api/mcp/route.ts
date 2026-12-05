import { createMcpHandler, withMcpAuth } from "mcp-handler";
import { registerTools } from "@/lib/mcp/tools";
import { verifyAccessToken } from "@/lib/oauth/verify";

export const maxDuration = 60;

const handler = createMcpHandler((server) => registerTools(server as unknown as Parameters<typeof registerTools>[0]), {
  serverInfo: { name: "compound", version: "1.1.0" },
});

const authed = withMcpAuth(handler, verifyAccessToken, { required: true });

export { authed as DELETE, authed as GET, authed as POST };
