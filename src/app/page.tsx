import { resolvePhotos } from "@/utils/supabase/photos";
import Link from "next/link";
import { cookies } from "next/headers";
import {
  Plane,

  Plus,
  ArrowRight,
  Search,
  Pencil,
  Flag,
  Star,
} from "lucide-react";
import { createClient } from "@/utils/supabase/server";
import { joinTrip } from "./trips/actions";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import FeedFilters from "./FeedFilters";
import ShareTripButton from "@/components/ShareTripButton";
import ThemeSwitch from "@/components/ThemeSwitch";
import FlashToast from "@/components/FlashToast";
import DeleteTripButton from "@/components/DeleteTripButton";

const TZ = "America/New_York";

const AIRPORTS = ["BWI", "IAD", "DCA"];

// Calendar date (YYYY-MM-DD) of a timestamp in the app's timezone, so date
// filtering lines up with what users see in the cards.
function etDate(iso: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(
    new Date(iso),
  );
}

function formatDate(start: string) {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: TZ,
  }).format(new Date(start));
}

function formatTimeRange(start: string, end: string) {
  const timeFmt = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: TZ,
  });
  return `${timeFmt.format(new Date(start))} – ${timeFmt.format(new Date(end))}`;
}

type TripRow = {
  id: string;
  airport: string;
  depart_window_start: string;
  depart_window_end: string;
  pickup_area: string;
  status: string;
  group_id: string | null;
  user_id: string;
  max_riders: number;
  profiles: { id: string; avatar_path: string | null; email: string; full_name: string | null; avatar_url: string | null } | null;
};

function displayName(profile: TripRow["profiles"]) {
  if (!profile) return "Anonymous";
  return profile.full_name ?? profile.email.split("@")[0];
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function TripCard({
  trip,
  seats,
  rightSlot,
  badge,
  rating,
}: {
  trip: TripRow;
  seats?: number;
  rightSlot?: React.ReactNode;
  badge?: React.ReactNode;
  rating?: { avg: number; count: number };
}) {
  return (
    <article className="border-b border-slate-200 py-4 dark:border-slate-700">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-xs text-muted-foreground">{formatDate(trip.depart_window_start)}</p>
          <p className="font-bold tracking-tight text-base sm:text-lg">{formatTimeRange(trip.depart_window_start, trip.depart_window_end)}</p>
        </div>
        <span className="font-mono text-3xl font-bold tracking-tight">{trip.airport}</span>
      </div>
      <div className="flex items-center gap-2 text-sm text-muted-foreground mt-1">
        <span className="size-2 rounded-full bg-[#0072ce] shrink-0" />
        <span className="break-words min-w-0">{trip.pickup_area}</span>
        <span className="flex-1 border-t border-dashed border-current min-w-3" />
        <Plane className="size-4 shrink-0" />
        {({ BWI: "Baltimore", DCA: "Reagan", IAD: "Dulles" } as Record<string,string>)[trip.airport] ?? trip.airport}
      </div>
      <div className="flex flex-wrap items-center gap-2 mt-3">
          {trip.profiles ? (
            <Link href={`/profile/${trip.user_id}`} className="shrink-0">
              <Avatar size="default">
                {trip.profiles.avatar_url && (
                  <AvatarImage
                    src={trip.profiles.avatar_url}
                    alt={displayName(trip.profiles)}
                  />
                )}
                <AvatarFallback className="bg-primary/10 text-primary font-semibold">
                  {initials(displayName(trip.profiles))}
                </AvatarFallback>
              </Avatar>
            </Link>
          ) : (
            <Avatar size="default" className="shrink-0">
              <AvatarFallback className="bg-primary/10 text-primary">
                <Plane className="h-5 w-5" />
              </AvatarFallback>
            </Avatar>
          )}
        {trip.profiles && <Link className="text-sm font-medium truncate max-w-36" href={`/profile/${trip.user_id}`}>{displayName(trip.profiles)}</Link>}
        {rating && <span className="inline-flex items-center gap-1 text-xs"><Star className="size-3" />{rating.avg.toFixed(1)}</span>}
        {seats != null && seats > 0 && <span className="text-xs text-muted-foreground">{seats} seat{seats === 1 ? "" : "s"} open</span>}
        {badge}
        <div className="ml-auto">{rightSlot}</div>
      </div>
    </article>

  );
}

function CampusSkyline() {
  return (
    <svg className="block w-full -mt-3" viewBox="0 0 370 92" aria-hidden="true">
      <circle cx="278" cy="53" r="37" fill="#0072ce"/>
      <path d="M98 53 Q164 68 230 22" stroke="#aec6df" strokeDasharray="4 5" fill="none"/>
      <path transform="translate(240 16) rotate(-30)" fill="#fff1d7" d="M-14 -2L-18 -8H-14L-9 -3H-3L-10 -17H-6L6 -3H16Q23 0 16 3H6L-6 17H-10L-3 3H-9L-14 8H-18Z"/>
      <path fill="#39618a" d="M0 92V72H28V64H55V84H124V70H145V76H181V60H193V76H210V68H232V84H308V62H328V73H370V92Z"/>
      <path fill="#eff0dc" d="M5 92V76H24V66L49 54L74 66V76H88V51H95V36L105 24L115 36V51H122V76H136V66L161 54L186 66V80H203V92Z"/>
      <path d="M105 26V15M98 42H113M98 48H113M32 73H70M142 73H181M95 61H118M95 72H118" stroke="#183959" strokeWidth="5" strokeDasharray="3 5"/>
      <path fill="#779695" d="M0 92Q7 65 20 85Q38 67 47 92H167Q181 69 194 84Q209 55 221 83Q237 70 253 92H310Q330 56 350 81Q365 66 370 92Z"/>
      <g transform="translate(244 61)"><path fill="#86c9ff" d="M0 18L9 10L21 9L32 0H58L71 11L86 14L90 25H0Z"/><path fill="#183959" d="M28 10L35 3H44V10ZM47 3H56L65 10H47Z"/><rect x="42" y="-6" width="13" height="5" rx="2" fill="#fff4d3"/><g fill="#091b32" stroke="#f7e9cd" strokeWidth="3"><circle cx="17" cy="25" r="6"/><circle cx="73" cy="25" r="6"/></g></g>
      </svg>
  );
}

function Landing() {
  return (
    <main className="min-h-dvh bg-[#fffefa] text-[#102747] dark:bg-[#142339] dark:text-[#e9f2ff] [--primary:#0072ce] [--primary-foreground:white]">
      <header className="bg-[#112d51] text-[#fffaf0]">
        <div className="mx-auto max-w-md px-5 pt-4">
          <div className="flex items-center justify-between">
            <strong className="flex gap-2 items-center text-xl tracking-tight">
              <Plane className="size-5 text-sky-300" /> Travel Buddy
            </strong>
            <Link href="/login" className="py-3 text-sm font-semibold hover:underline">Sign in</Link>
          </div>
          <h1 className="mt-5 mb-3 font-serif text-[clamp(32px,9vw,42px)] leading-[1.06] font-bold tracking-tight">
            Share a ride to<br />the airport.
          </h1>
          <CampusSkyline />
        </div>
      </header>
      <div className="mx-auto max-w-md px-5 py-6">
        <p className="text-base leading-6">
          Find students at your school heading to the same airport and split the fare.
        </p>
        <Link href="/login?mode=signup" className="my-5 flex h-12 items-center justify-center gap-2 rounded-xl bg-[#0072ce] font-bold text-white hover:bg-[#005ea9]">
          Get started with .edu <ArrowRight className="size-4" />
        </Link>
        <section aria-labelledby="steps">
          <h2 id="steps" className="font-serif text-2xl font-bold tracking-tight">How it works</h2>
          <ol className="mt-2 divide-y divide-slate-200 dark:divide-slate-700">
            {[
              ["Find a ride", "Check pickup spots and departure times for your airport."],
              ["Join or post", "Join a classmate’s trip or post your own pickup window."],
              ["Meet up", "Use group chat to pick a meeting spot and agree on how to split the fare."],
            ].map(([title, detail], index) => (
              <li key={title} className="flex gap-4 py-4">
                <span aria-hidden="true" className="font-mono text-sm pt-0.5 text-[#0072ce] dark:text-sky-300">0{index + 1}</span>
                <div>
                  <h3 className="font-semibold">{title}</h3>
                  <p className="mt-1 text-sm leading-5 text-muted-foreground">{detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
        <footer className="border-t pt-4 text-xs leading-5 text-muted-foreground">
          By continuing you agree to our <Link href="/terms" className="underline">Terms</Link> and <Link href="/privacy" className="underline">Privacy Policy</Link>.
        </footer>
      </div>
    </main>
  );
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    message?: string;
    airport?: string;
    date?: string;
    area?: string;
  }>;
}) {
  const params = await searchParams;

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return <Landing />;
  }

  // Filter feed to the current user's school so students only see their own.
  const userSchool = user.email?.split("@")[1] ?? "";

  // User ids in a block relationship with me (either direction) — their trips
  // are hidden from my feed and mine from theirs.
  const { data: blockedRows } = await supabase.rpc("blocked_with_me");
  const blockedIds = ((blockedRows as string[] | null) ?? []).filter(Boolean);

  let query = supabase
    .from("trips")
    .select(
      "id, airport, depart_window_start, depart_window_end, pickup_area, status, group_id, user_id, max_riders, profiles ( id, email, full_name, avatar_url, avatar_path )",
    )
    .eq("school", userSchool)
    .neq("status", "closed")
    .gte("depart_window_start", new Date().toISOString());

  if (blockedIds.length > 0) {
    query = query.not("user_id", "in", `(${blockedIds.join(",")})`);
  }

  const { data } = await query
    .order("depart_window_start", { ascending: true })
    .limit(100);

  const all = (data ?? []) as unknown as TripRow[];
  await resolvePhotos(supabase, all.map(t => t.profiles));
  const myTrips = all.filter((t) => t.user_id === user.id);
  const myGroupIds = new Set(
    myTrips.map((t) => t.group_id).filter((g): g is string => !!g),
  );

  // Filters apply to the discovery feed only; "Your trips" always shows in full.
  const activeAirport = AIRPORTS.includes(params.airport ?? "")
    ? params.airport!
    : "";
  const activeDate = params.date ?? "";
  const activeArea = (params.area ?? "").trim();
  const filtersActive = !!activeAirport || !!activeDate || !!activeArea;

  const otherTrips = all
    .filter((t) => t.user_id !== user.id)
    .filter((t) => !activeAirport || t.airport === activeAirport)
    .filter((t) => !activeDate || etDate(t.depart_window_start) === activeDate)
    .filter(
      (t) =>
        !activeArea ||
        t.pickup_area.toLowerCase().includes(activeArea.toLowerCase()),
    );

  // Reputation summaries for the people shown in the discovery feed.
  const otherUserIds = [...new Set(otherTrips.map((t) => t.user_id))];
  const ratingByUser = new Map<string, { avg: number; count: number }>();
  if (otherUserIds.length > 0) {
    const { data: rs } = await supabase
      .from("profile_ratings")
      .select("user_id, avg_score, rating_count")
      .in("user_id", otherUserIds);
    for (const s of rs ?? []) {
      ratingByUser.set(s.user_id as string, {
        avg: Number(s.avg_score),
        count: s.rating_count as number,
      });
    }
  }

  // Rider counts for matched groups shown in the feed, so we can surface
  // "Full" and disable the Join button when a group has hit its max_riders.
  const matchedGroupIds = [
    ...new Set(
      otherTrips
        .filter((t) => t.group_id && !myGroupIds.has(t.group_id))
        .map((t) => t.group_id as string),
    ),
  ];
  const groupRiderCount = new Map<string, number>();
  if (matchedGroupIds.length > 0) {
    const { data: gc } = await supabase
      .from("trips")
      .select("group_id")
      .in("group_id", matchedGroupIds);
    for (const row of gc ?? []) {
      const g = row.group_id as string;
      groupRiderCount.set(g, (groupRiderCount.get(g) ?? 0) + 1);
    }
  }

  const todayEt = etDate(new Date().toISOString());

  // Past rides the user was matched into — surfaced so they can rate buddies.
  const { data: pastData } = await supabase
    .from("trips")
    .select("id, airport, depart_window_start, depart_window_end, group_id")
    .eq("user_id", user.id)
    .not("group_id", "is", null)
    .lt("depart_window_end", new Date().toISOString())
    .order("depart_window_end", { ascending: false })
    .limit(20);

  const seenPastGroups = new Set<string>();
  const pastRides = (pastData ?? []).filter((t) => {
    const g = t.group_id as string | null;
    if (!g || seenPastGroups.has(g)) return false;
    seenPastGroups.add(g);
    return true;
  });

  return (
    <main className="min-h-dvh bg-[#fffefa] text-[#102747] dark:bg-[#142339] dark:text-[#e9f2ff] [--primary:#0072ce] [--primary-foreground:white]">
      <header className="bg-[#112d51] text-[#fffaf0]">
        <div className="mx-auto max-w-md px-5 pt-4">
          <div className="flex items-center justify-between">
            <strong className="flex gap-2 items-center text-xl tracking-tight"><Plane className="size-5 text-sky-300"/>Travel Buddy</strong>
            <span className="text-xs">{userSchool === "jhu.edu" ? "Johns Hopkins" : userSchool}</span>
            <ThemeSwitch />
          </div>
          <h1 className="font-serif text-[33px] tracking-tight font-bold mt-3">Departures</h1>
          <CampusSkyline />
        </div>
      </header>
      <div className="mx-auto max-w-md px-5 pb-6 flex flex-col gap-5">
        <FlashToast message={params.message} error={params.error} />

        {myTrips.length > 0 && (
          <section className="pt-4">
            <h2 className="text-sm font-semibold">Your trips</h2>
            <div className="space-y-3">
              {myTrips.map((t) => (
                <TripCard
                  key={t.id}
                  trip={{ ...t, profiles: null }}
                  badge={
                    t.group_id ? (
                      <Badge variant="default" className="gap-1">
                        Matched
                      </Badge>
                    ) : (
                      <Badge
                        variant="secondary"
                        className="gap-1 bg-sky-100 text-sky-900 ring-sky-200 ring-1"
                      >
                        <Search className="h-3 w-3" />
                        Looking
                      </Badge>
                    )
                  }
                  rightSlot={
                    <div className="flex items-center gap-2">
                      {t.group_id ? (
                        <Link
                          href={`/groups/${t.group_id}`}
                          className={buttonVariants({
                            variant: "outline",
                            size: "sm",
                          })}
                        >
                          View <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      ) : (
                        <>
                          <ShareTripButton
                            tripId={t.id}
                            airport={t.airport}
                            date={formatDate(t.depart_window_start)}
                          />
                          <Link
                            href={`/trips/${t.id}/edit`}
                            aria-label="Edit trip"
                            title="Edit trip"
                            className={buttonVariants({
                              variant: "ghost",
                              size: "icon-sm",
                              className: "text-muted-foreground hover:text-foreground",
                            })}
                          >
                            <Pencil className="h-4 w-4" />
                          </Link>
                        </>
                      )}
                      <DeleteTripButton tripId={t.id} />
                    </div>
                  }
                />
              ))}
            </div>
          </section>
        )}

        <Link href="/trips/new" className="flex items-center justify-center rounded-xl bg-[#0072ce] text-white font-bold h-12 gap-2"><Plus className="size-5" />Post a trip</Link>
        <section className="space-y-0">
          <h2 className="sr-only">Students going your way</h2>
          <FeedFilters
            airport={activeAirport}
            date={activeDate}
            area={activeArea}
            minDate={todayEt}
          />
          {otherTrips.length === 0 ? (
            <p role="status" className="py-4 text-sm text-muted-foreground">
              {filtersActive ? "No trips match your filters." : "No other trips right now."}
            </p>
          ) : (
            <div className="space-y-0">
              {otherTrips.map((t) => {
                const sharedGroup = !!t.group_id && myGroupIds.has(t.group_id);
                const isFull =
                  !!t.group_id &&
                  !sharedGroup &&
                  (groupRiderCount.get(t.group_id) ?? 0) >= t.max_riders;
                return (
                  <TripCard
                    key={t.id}
                    trip={t}
                    seats={Math.max(0, t.max_riders - (t.group_id ? groupRiderCount.get(t.group_id) ?? 1 : 1))}
                    rating={ratingByUser.get(t.user_id)}
                    badge={
                      sharedGroup ? (
                        <Badge className="bg-primary/15 text-primary ring-primary/20 ring-1">
                          In your group
                        </Badge>
                      ) : isFull ? (
                        <Badge
                          variant="secondary"
                          className="bg-muted text-muted-foreground ring-1 ring-border"
                        >
                          Full
                        </Badge>
                      ) : t.status === "matched" ? (
                        <Badge
                          variant="secondary"
                          className="bg-muted text-muted-foreground"
                        >
                          Matched
                        </Badge>
                      ) : null
                    }
                    rightSlot={
                      <div className="flex items-center gap-1.5">
                        {sharedGroup ? (
                          <Link
                            href={`/groups/${t.group_id}`}
                            className={buttonVariants({ variant: "outline", size: "sm" })}
                          >
                            View <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        ) : isFull ? (
                          <Button type="button" size="sm" disabled>
                            Full
                          </Button>
                        ) : (
                          <form action={joinTrip}>
                            <input type="hidden" name="trip_id" value={t.id} />
                            <Button type="submit" size="sm">
                              Join
                            </Button>
                          </form>
                        )}
                        <Link
                          href={`/report/${t.user_id}?from=${encodeURIComponent("/")}`}
                          aria-label="Report or block"
                          title="Report or block"
                          className={buttonVariants({
                            variant: "ghost",
                            size: "icon-sm",
                            className:
                              "text-muted-foreground hover:text-destructive",
                          })}
                        >
                          <Flag className="h-4 w-4" />
                        </Link>
                      </div>
                    }
                  />
                );
              })}
            </div>
          )}
        </section>

        {pastRides.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-sm font-semibold">Past rides</h2>
            <div className="space-y-3">
              {pastRides.map((t) => (
                <Card key={t.id} className="py-0">
                  <CardContent className="flex items-center gap-3 px-4 py-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                      <Plane className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium leading-tight">
                        {t.airport} · {formatDate(t.depart_window_start)}
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Rate the buddies you rode with
                      </p>
                    </div>
                    <Link
                      href={`/groups/${t.group_id}`}
                      className={buttonVariants({ variant: "outline", size: "sm" })}
                    >
                      <Star className="h-3.5 w-3.5" />
                      Rate
                    </Link>
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
