import { exportData } from "@/server/services/account";
import { getServiceContext } from "@/server/services/context";

export async function GET() {
  const data = await exportData(await getServiceContext());
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": 'attachment; filename="life-os-data.json"',
      "Cache-Control": "private, no-store",
    },
  });
}
