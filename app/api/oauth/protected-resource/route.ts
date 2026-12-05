import { generateProtectedResourceMetadata, getPublicOrigin, metadataCorsOptionsRequestHandler } from "mcp-handler";
import { MCP_PATH, SCOPE } from "@/lib/oauth/tokens";

export function GET(request: Request) {
  const origin = getPublicOrigin(request);
  const metadata = generateProtectedResourceMetadata({
    authServerUrls: [origin],
    resourceUrl: `${origin}${MCP_PATH}`,
    additionalMetadata: { scopes_supported: [SCOPE], bearer_methods_supported: ["header"], resource_name: "Compound" },
  });
  return Response.json(metadata, { headers: { "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store" } });
}

export const OPTIONS = metadataCorsOptionsRequestHandler();
