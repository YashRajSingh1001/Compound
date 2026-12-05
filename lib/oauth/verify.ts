import "server-only";

import { getPublicOrigin } from "mcp-handler";
import { MCP_PATH, readToken, type AccessClaims } from "./tokens";

export function verifyAccessToken(request: Request, token?: string) {
  const claims = readToken<AccessClaims>(token, "access");
  if (!claims || !token) return undefined;
  if (claims.sub !== process.env.COMPOUND_USER_ID) return undefined;
  if (claims.aud !== `${getPublicOrigin(request)}${MCP_PATH}`) return undefined;
  return { token, clientId: claims.cid, scopes: claims.scope.split(" "), expiresAt: claims.exp, extra: { grantId: claims.gid } };
}
