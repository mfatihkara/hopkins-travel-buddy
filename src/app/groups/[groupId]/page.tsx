import { resolvePhotos } from "@/utils/supabase/photos";
import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { cookies } from "next/headers";
import { ArrowLeft, CalendarPlus, MapPin, Clock, LogOut, Flag, Star, Wallet, Users, Car, Crown } from "lucide-react";
import { createClient } from "@/utils/supabase/server";
import { Card, CardContent } from "@/components/ui/card";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import Chat from "./Chat";
import RatingStars from "./RatingStars";
import { leaveGroup, setGroupFare } from "./actions";
import { getUberDeepLink } from "@/lib/uber-price";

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
  return `${dateFmt.format(s)} · ${timeFmt.format(s)} – ${timeFmt.format(e)}`;
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

type Trip = {
  id: string;
  user_id: string;
  pickup_area: string;
  depart_window_start: string;
  depart_window_end: string;
  profiles: { id: string; avatar_path: string | null; email: string; full_name: string | null; avatar_url: string | null } | null;
};

type Message = {
  id: string;
  group_id: string;
  user_id: string;
  body: string;
  created_at: string;
};

export default async function GroupPage({
  params,
  searchParams,
}: {
  params: Promise<{ groupId: string }>;
  searchParams: Promise<{ error?: string; message?: string }>;
}) {
  const { groupId } = await params;
  const { error: errorMsg, message } = await searchParams;

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: group }, { data: tripsData }, { data: messagesData }, { count: messageCount }] =
    await Promise.all([
      supabase
        .from("trip_groups")
        .select("id, airport, created_at, fare_estimate_cents, organizer_id, max_riders")
        .eq("id", groupId)
        .maybeSingle(),
      supabase
        .from("trips")
        .select(
          "id, user_id, pickup_area, depart_window_start, depart_window_end, profiles ( id, email, full_name, avatar_url, avatar_path )",
        )
        .eq("group_id", groupId)
        .order("depart_window_start", { ascending: true }),
      supabase
        .from("messages")
        .select("id, group_id, user_id, body, created_at")
        .eq("group_id", groupId)
        .order("created_at", { ascending: false })
        .limit(50),
      supabase
        .from("messages")
        .select("*", { count: "exact", head: true })
        .eq("group_id", groupId),
    ]);

  if (!group || !tripsData?.length) notFound();

  const trips = (tripsData ?? []) as unknown as Trip[];
  const initialMessages = ((messagesData ?? []) as Message[]).reverse(); // newest-last for display

  const iAmMember = trips.some((t) => t.user_id === user.id);
  if (!iAmMember) {
    redirect("/?error=" + encodeURIComponent("You're not in this group."));
  }

  await resolvePhotos(supabase, trips.map(t => t.profiles));
  const seen = new Set<string>();
  const members = trips.flatMap((t) => {
    if (seen.has(t.user_id)) return [];
    seen.add(t.user_id);
    return [
      {
        user_id: t.user_id,
        full_name: t.profiles?.full_name ?? null,
        email: t.profiles?.email ?? "",
        avatar_url: t.profiles?.avatar_url ?? null,
      },
    ];
  });

  // The ride is "done" (and thus rateable) once my own window has passed.
  const myTrip = trips.find((t) => t.user_id === user.id);
  const rideCompleted =
    !!myTrip && new Date(myTrip.depart_window_end) < new Date();

  // My existing ratings for this group + everyone's public rating summary.
  const memberIds = members.map((m) => m.user_id);
  const [{ data: myRatingsData }, { data: summaryData }] = await Promise.all([
    supabase
      .from("ratings")
      .select("ratee_id, score")
      .eq("rater_id", user.id)
      .eq("group_id", groupId),
    supabase
      .from("profile_ratings")
      .select("user_id, avg_score, rating_count")
      .in("user_id", memberIds),
  ]);

  const myRatings = new Map<string, number>(
    (myRatingsData ?? []).map((r) => [r.ratee_id as string, r.score as number]),
  );
  const summaries = new Map<
    string,
    { avg: number; count: number }
  >(
    (summaryData ?? []).map((s) => [
      s.user_id as string,
      { avg: Number(s.avg_score), count: s.rating_count as number },
    ]),
  );

  // Fare-split estimate. Try to get a live Uber price first; fall back to
  // airport defaults if the API isn't configured or the call fails.
  const DEFAULT_FARE_CENTS: Record<string, number> = {
    BWI: 4500,
    DCA: 8000,
    IAD: 9500,
  };

  const organizerTrip = trips.find(
    (t) => t.user_id === (group as { organizer_id?: string }).organizer_id,
  );
  const pickupForLink =
    organizerTrip?.pickup_area ?? myTrip?.pickup_area ?? "";

  const uberDeepLink = pickupForLink
    ? getUberDeepLink(pickupForLink, group.airport)
    : null;

  const isCustomFare = group.fare_estimate_cents != null;

  const totalFareCents =
    group.fare_estimate_cents ?? DEFAULT_FARE_CENTS[group.airport] ?? 6000;

  const riderCount = Math.max(members.length, 1);
  const perPersonCents = Math.ceil(totalFareCents / riderCount);
  const usd = (cents: number) =>
    (cents / 100).toLocaleString("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
    });

  const organizerId = (group as { organizer_id?: string }).organizer_id;
  const organizer = members.find((m) => m.user_id === organizerId);
  const organizerName =
    organizer?.full_name ?? organizer?.email.split("@")[0] ?? "The organizer";
  const iAmOrganizer = organizerId === user.id;

  return (
    <main className="min-h-dvh">
      <header className="sticky top-0 z-10 border-b bg-background/80 backdrop-blur">
        <div className="mx-auto flex max-w-md items-center gap-3 px-4 py-3">
          <Link
            href="/"
            className="inline-flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Back"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div className="flex flex-1 items-center gap-2">
            <div>
              <h1 className="text-base font-bold leading-tight">
                <span className="font-black">{group.airport}</span> · Group
              </h1>
              <p className="text-xs text-muted-foreground">
                {members.length}/{(group as { max_riders?: number }).max_riders ?? 4} riders
              </p>
            </div>
          </div>
          <form action={leaveGroup}>
            <input type="hidden" name="group_id" value={groupId} />
            <Button
              type="submit"
              variant="ghost"
              size="sm"
              className="text-muted-foreground hover:text-destructive gap-1.5"
            >
              <LogOut className="h-4 w-4" />
              Leave
            </Button>
          </form>
        </div>
      </header>

      <div className="mx-auto max-w-md px-4 py-4 space-y-3">
        {message && (
          <div className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-800 ring-1 ring-green-200">
            {message}
          </div>
        )}
        {errorMsg && (
          <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800 ring-1 ring-red-200">
            {errorMsg}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-x-2 border-b pb-3">
          <div className="min-w-0 space-y-1">
            <p className="text-sm font-semibold">
              {formatWindow((organizerTrip ?? trips[0]).depart_window_start, (organizerTrip ?? trips[0]).depart_window_end)}
            </p>
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <MapPin className="size-4 shrink-0" />
              <span className="break-words">{pickupForLink}</span>
            </p>
          </div>
          <Link
            href={`/groups/${groupId}/calendar`}
            aria-label="Add to calendar"
            className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-primary hover:underline"
          >
            <CalendarPlus className="h-3.5 w-3.5" />
            Calendar
          </Link>
        </div>

        <details className="group">
          <summary className="cursor-pointer py-2 font-semibold text-sm">
            Members · {members.length}
          </summary>
          <Card className="py-0">
            <CardContent className="px-0 py-0">
              <ul className="divide-y">
                {trips.map((t) => {
                  const name =
                    t.profiles?.full_name ??
                    t.profiles?.email.split("@")[0] ??
                    "Member";
                  const isMe = t.user_id === user.id;
                  const summary = summaries.get(t.user_id);
                  const myScore = myRatings.get(t.user_id) ?? 0;
                  return (
                    <li key={t.id} className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        {isMe ? (
                          <Avatar size="lg" className="shrink-0">
                            {t.profiles?.avatar_url && (
                              <AvatarImage src={t.profiles.avatar_url} alt={name} />
                            )}
                            <AvatarFallback className="bg-primary/10 text-sm font-semibold text-primary">
                              {initials(name)}
                            </AvatarFallback>
                          </Avatar>
                        ) : (
                          <Link href={`/profile/${t.user_id}`} className="shrink-0">
                            <Avatar size="lg">
                              {t.profiles?.avatar_url && (
                                <AvatarImage src={t.profiles.avatar_url} alt={name} />
                              )}
                              <AvatarFallback className="bg-primary/10 text-sm font-semibold text-primary">
                                {initials(name)}
                              </AvatarFallback>
                            </Avatar>
                          </Link>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="font-medium leading-tight truncate">
                            {isMe ? (
                              name
                            ) : (
                              <Link
                                href={`/profile/${t.user_id}`}
                                className="hover:text-primary hover:underline"
                              >
                                {name}
                              </Link>
                            )}
                            {isMe && (
                              <span className="ml-1 text-muted-foreground font-normal">
                                (you)
                              </span>
                            )}
                            {t.user_id === (group as { organizer_id?: string }).organizer_id && (
                              <span className="ml-1.5 inline-flex items-center gap-0.5 align-middle text-xs font-normal text-amber-600">
                                <Crown className="h-3 w-3 fill-amber-400 text-amber-500" />
                                Organizer
                              </span>
                            )}
                            {summary && (
                              <span className="ml-2 inline-flex items-center gap-0.5 align-middle text-xs font-normal text-muted-foreground">
                                <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                                {summary.avg.toFixed(1)}
                                <span className="text-muted-foreground/70">
                                  ({summary.count})
                                </span>
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-muted-foreground truncate flex items-center gap-1 mt-0.5">
                            <Clock className="h-3 w-3 shrink-0" />
                            {formatWindow(
                              t.depart_window_start,
                              t.depart_window_end,
                            )}
                          </p>
                          <p className="text-xs text-muted-foreground truncate flex items-center gap-1 mt-0.5">
                            <MapPin className="h-3 w-3 shrink-0" />
                            {t.pickup_area}
                          </p>
                        </div>
                        {!isMe && (
                          <Link
                            href={`/report/${t.user_id}?from=${encodeURIComponent(
                              `/groups/${groupId}`,
                            )}`}
                            aria-label={`Report or block ${name}`}
                            title="Report or block"
                            className={buttonVariants({
                              variant: "ghost",
                              size: "icon-sm",
                              className:
                                "shrink-0 text-muted-foreground hover:text-destructive",
                            })}
                          >
                            <Flag className="h-4 w-4" />
                          </Link>
                        )}
                      </div>
                      {!isMe && rideCompleted && (
                        <div className="mt-2 flex items-center gap-2 pl-[3.75rem]">
                          <span className="text-xs text-muted-foreground">
                            {myScore ? "Your rating" : "Rate this ride"}
                          </span>
                          <RatingStars
                            groupId={groupId}
                            rateeId={t.user_id}
                            current={myScore}
                          />
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </CardContent>
          </Card>
        </details>

        <section className="space-y-2">
          <h2 className="text-sm font-semibold">
            Chat
          </h2>
          <Chat
            groupId={groupId}
            currentUserId={user.id}
            initialMessages={initialMessages}
            members={members}
            totalMessages={messageCount ?? 0}
          />
        </section>

        <section className="space-y-2">
          <h2 className="text-sm font-semibold">
            Cost split
          </h2>
          <Card className="py-0">
            <CardContent className="px-4 py-5 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs text-muted-foreground">
                    {isCustomFare ? "Confirmed per person" : "Estimated per person"}
                  </p>
                  <p className="text-2xl font-bold leading-tight">
                    {usd(perPersonCents)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {uberDeepLink && (
                    <a
                      href={uberDeepLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={buttonVariants({ variant: "outline", size: "sm", className: "gap-1.5 shrink-0" })}
                    >
                      <Car className="h-3.5 w-3.5" />
                      Uber quote
                    </a>
                  )}
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <Wallet className="h-5 w-5" />
                  </div>
                </div>
              </div>

              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Users className="h-3.5 w-3.5 shrink-0" />
                {usd(totalFareCents)} split {riderCount}{" "}
                {riderCount === 1 ? "way" : "ways"}
                {isCustomFare ? " · confirmed" : " · estimate"}
              </p>

              <form
                action={setGroupFare}
                className="flex items-end gap-2 border-t pt-4"
              >
                <input type="hidden" name="group_id" value={groupId} />
                <div className="flex-1 space-y-1">
                  <label
                    htmlFor="fare"
                    className="text-xs font-medium text-muted-foreground"
                  >
                    Set the real fare (total)
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                      $
                    </span>
                    <Input
                      id="fare"
                      name="fare"
                      type="number"
                      min={0}
                      max={10000}
                      step="0.01"
                      defaultValue={(totalFareCents / 100).toFixed(2)}
                      className="h-10 pl-6"
                    />
                  </div>
                </div>
                <Button type="submit" variant="outline" size="lg">
                  Save
                </Button>
              </form>

              <p className="text-[11px] leading-relaxed text-muted-foreground">
                Tap <span className="font-medium">Uber quote</span> to see the real fare, then enter it below so everyone knows their share.
              </p>
            </CardContent>
          </Card>
        </section>

        <section className="space-y-2">
          <h2 className="text-sm font-semibold">Book &amp; split</h2>
          <Card className="py-0 shadow-sm">
            <CardContent className="px-4 py-5 space-y-4">
              <p className="flex items-center gap-1.5 text-sm">
                <Crown className="h-4 w-4 shrink-0 fill-amber-400 text-amber-500" />
                <span>
                  {iAmOrganizer ? (
                    <span className="font-semibold">You&apos;re booking this ride.</span>
                  ) : (
                    <>
                      <span className="font-semibold">{organizerName}</span> books the Uber.
                    </>
                  )}
                </span>
              </p>

              <details>
                <summary className="cursor-pointer py-2 text-sm font-semibold text-primary">
                  How to split the fare
                </summary>
                <ol className="mt-2 space-y-2.5 text-sm">
                  {[
                    iAmOrganizer
                      ? "Request the ride in Uber at your pickup time."
                      : `${organizerName} requests the ride in Uber.`,
                    "Once a driver is assigned, open the trip details → Split fare → add each rider.",
                    "Everyone accepts the split in their Uber app — Uber charges each card.",
                  ].map((step, i) => (
                    <li key={i} className="flex gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                        {i + 1}
                      </span>
                      <span className="pt-0.5 text-muted-foreground">{step}</span>
                    </li>
                  ))}
                </ol>
                <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                  Each rider needs an Uber account. Share phone numbers in the group chat so the organizer can add everyone.
                </p>
              </details>

              {uberDeepLink && (
                <a
                  href={uberDeepLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonVariants({
                    variant: iAmOrganizer ? "default" : "outline",
                    size: "lg",
                    className: "w-full gap-2",
                  })}
                >
                  <Car className="h-4 w-4" />
                  Open Uber
                </a>
              )}
            </CardContent>
          </Card>
        </section>

      </div>
    </main>
  );
}
