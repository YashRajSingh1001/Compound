import { CLIENT_TTL, SCOPE, allowedRedirect, signToken } from "@/lib/oauth/tokens";

const headers = { "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*" };

export async function POST(request: Request) {
  let body: { redirect_uris?: unknown; client_name?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "invalid_client_metadata", error_description: "Send the registration as JSON" }, { status: 400, headers });
  }
  const listed = Array.isArray(body.redirect_uris) ? body.redirect_uris : [];
  const uris = listed.filter((uri): uri is string => typeof uri === "string" && allowedRedirect(uri));
  if (!uris.length || uris.length !== listed.length) {
    return Response.json(
      { error: "invalid_redirect_uri", error_description: "Only Claude's callback addresses can connect to Compound" },
      { status: 400, headers },
    );
  }
  const name = typeof body.client_name === "string" && body.client_name.trim() ? body.client_name.trim().slice(0, 80) : "Claude";
  return Response.json(
    {
      client_id: signToken({ typ: "client", redirect_uris: uris, name }, CLIENT_TTL),
      client_id_issued_at: Math.floor(Date.now() / 1000),
      client_name: name,
      redirect_uris: uris,
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
      scope: SCOPE,
    },
    { status: 201, headers },
  );
}
