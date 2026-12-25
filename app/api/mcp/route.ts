import { createMcpHandler, withMcpAuth } from "mcp-handler";
import { registerTools } from "@/lib/mcp/tools";
import { registerV2Tools } from "@/lib/mcp/tools-v2";
import { registerHealthTools } from "@/lib/mcp/tools-health";
import { registerUsageTools } from "@/lib/mcp/tools-usage";
import { registerNutritionTools } from "@/lib/mcp/tools-nutrition";
import { registerActivityTools } from "@/lib/mcp/tools-activity";
import { registerMoneyTools } from "@/lib/mcp/tools-money";
import { registerPlanTools } from "@/lib/mcp/tools-plan";
import { registerVocabTools } from "@/lib/mcp/tools-vocab";
import { trackUsage } from "@/lib/mcp/usage";
import { verifyAccessToken } from "@/lib/oauth/verify";

export const maxDuration = 60;

const handler = createMcpHandler(
  (server) => {
    const tracked = trackUsage(server as unknown as Parameters<typeof registerV2Tools>[0]);
    registerV2Tools(tracked);
    registerVocabTools(tracked as unknown as Parameters<typeof registerVocabTools>[0]);
    registerTools(tracked as unknown as Parameters<typeof registerTools>[0]);
    registerUsageTools(tracked as unknown as Parameters<typeof registerUsageTools>[0]);
    registerHealthTools(tracked as unknown as Parameters<typeof registerHealthTools>[0]);
    registerNutritionTools(tracked as unknown as Parameters<typeof registerNutritionTools>[0]);
    registerActivityTools(tracked as unknown as Parameters<typeof registerActivityTools>[0]);
    registerMoneyTools(tracked as unknown as Parameters<typeof registerMoneyTools>[0]);
    registerPlanTools(tracked as unknown as Parameters<typeof registerPlanTools>[0]);
  },
  { serverInfo: { name: "compound", version: "2.1.0" } },
);

const authed = withMcpAuth(handler, verifyAccessToken, { required: true });

export { authed as DELETE, authed as GET, authed as POST };
