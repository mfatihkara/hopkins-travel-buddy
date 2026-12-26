import { cookies } from "next/headers";
import { createClient } from "@/utils/supabase/server";

export async function GET(request: Request, { params }: { params: Promise<{ groupId: string }> }) {
  const { groupId } = await params;
  const client = createClient(await cookies());
  const { data: { user } } = await client.auth.getUser();
  if (!user) return new Response(null, { status: 401 });

  // The signed-in rider's message read policy restricts access to their groups.
  let query = client.from("messages")
    .select("id, group_id, user_id, body, created_at")
    .eq("group_id", groupId);
  const since = new URL(request.url).searchParams.get("since");
  if (since && Number.isFinite(Date.parse(since))) query = query.gte("created_at", since);
  const { data, error } = await query.order("created_at", { ascending: !since })
    .order("id").limit(50);
  if (error) return new Response(null, { status: 503 });
  return Response.json(data, { headers: { "Cache-Control": "private, no-store" } });
}
