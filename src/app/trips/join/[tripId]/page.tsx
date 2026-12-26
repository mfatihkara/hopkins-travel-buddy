import { resolvePhotos } from "@/utils/supabase/photos";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import RideTicket from "@/components/RideTicket";
import { schoolDomains } from "@/lib/school";
import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { cookies } from "next/headers";
import { ArrowLeft, ArrowRight, MapPin } from "lucide-react";
import { createClient } from "@/utils/supabase/server";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { joinTripCreatingMine } from "../../actions";

const TZ = "America/New_York";

function formatWindow(start: string, end: string) {
  const s = new Date(start);
  const e = new Date(end);
  const dateFmt = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: TZ,
  });
  const timeFmt = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: TZ,
  });
  return {
    date: dateFmt.format(s),
    range: `${timeFmt.format(s)} – ${timeFmt.format(e)}`,
  };
}

function displayName(profile: { email: string; full_name: string | null } | null) {
  if (!profile) return "this student";
  return profile.full_name ?? profile.email.split("@")[0];
}

export default async function JoinTripPage({
  params,
  searchParams,
}: {
  params: Promise<{ tripId: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { tripId } = await params;
  const search = await searchParams;

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: trip } = await supabase
    .from("trips")
    .select(
      "id, school, airport, depart_window_start, depart_window_end, pickup_area, status, profiles ( id, email, full_name, avatar_url, avatar_path )",
    )
    .eq("id", tripId)
    .maybeSingle();

  if (!trip || !schoolDomains(user.email).includes(trip.school)) notFound();

  const { date, range } = formatWindow(trip.depart_window_start, trip.depart_window_end);
  const profile = trip.profiles as unknown as { id: string; email: string; full_name: string | null; avatar_url: string | null; avatar_path: string | null } | null;
  await resolvePhotos(supabase, [profile]);

  return (
    <main className="min-h-dvh">
      <header className="sticky top-0 z-10 border-b bg-background/80 backdrop-blur">
        <div className="mx-auto flex max-w-md items-center gap-2 px-4 py-3">
          <Link
            href="/"
            className="inline-flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Back"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <h1 className="font-serif text-2xl font-bold tracking-tight">Join trip</h1>
        </div>
      </header>

      <div className="mx-auto max-w-md px-4 py-6 space-y-4 pb-[max(env(safe-area-inset-bottom),1.5rem)]">
        <RideTicket date={date} windowLabel={range} airport={trip.airport} pickup={trip.pickup_area}>
          <Avatar>
            {profile?.avatar_url && <AvatarImage src={profile.avatar_url} alt="" />}
            <AvatarFallback>{displayName(profile).split(/\s+/).map(part => part[0]).join("").slice(0, 2).toUpperCase()}</AvatarFallback>
          </Avatar>
          <span className="truncate">Posted by {displayName(profile)}</span>
        </RideTicket>

        <form action={joinTripCreatingMine} className="space-y-4">
          <input type="hidden" name="trip_id" value={trip.id} />
          <Card className="py-0">
            <CardContent className="px-4 py-5 space-y-1.5">
              <Label htmlFor="pickup_area" className="flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-muted-foreground" />
                Your pickup area
              </Label>
              <Input
                type="text"
                id="pickup_area" name="pickup_area"
                required
                maxLength={100}
                placeholder="Charles Village, Bloomberg…"
                className="h-11"
              />
            </CardContent>
          </Card>

          {search.error && (
            <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800 ring-1 ring-red-200">
              {search.error}
            </div>
          )}

          <Button type="submit" size="xl" className="w-full gap-2">
            Confirm &amp; join <ArrowRight className="size-4" />
          </Button>
          <p className="text-sm text-muted-foreground">Joining creates a trip with the same airport and time window. Agree on a pickup time in group chat.</p>
        </form>
      </div>
    </main>
  );
}
