import { createMcpHandler, withMcpAuth } from "mcp-handler";
import { registerTools } from "@/lib/mcp/tools";
import { registerV2Tools } from "@/lib/mcp/tools-v2";
import { registerVocabTools } from "@/lib/mcp/tools-vocab";
import { verifyAccessToken } from "@/lib/oauth/verify";

export const maxDuration = 60;

const handler = createMcpHandler(
  (server) => {
    registerV2Tools(server as unknown as Parameters<typeof registerV2Tools>[0]);
    registerVocabTools(server as unknown as Parameters<typeof registerVocabTools>[0]);
    registerTools(server as unknown as Parameters<typeof registerTools>[0]);
  },
  { serverInfo: { name: "compound", version: "2.0.0" } },
);

const authed = withMcpAuth(handler, verifyAccessToken, { required: true });

export { authed as DELETE, authed as GET, authed as POST };
