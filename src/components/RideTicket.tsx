export default function RideTicket({
  date, windowLabel, pickup, airport, children,
}: {
  date: string;
  windowLabel?: string;
  pickup: string;
  airport: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl bg-[#102d50] px-5 py-3 text-[#fffefa] dark:bg-[#254468]">
      <p className="text-xs text-[#d4e4f9]">{date}</p>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          {windowLabel && <p className="font-bold tracking-tight">{windowLabel}</p>}
          <p className="flex items-center gap-2 text-sm">
            <span className="size-2 shrink-0 rounded-full bg-sky-300" />
            <span className="break-words">{pickup}</span>
          </p>
        </div>
        <span className="flex-1 border-t border-dashed border-sky-200/70" />
        <strong className="font-mono text-4xl tracking-tight">{airport}</strong>
      </div>
      <div className="mt-2 flex items-center gap-2 border-t border-dashed border-sky-200/50 pt-2 text-sm">
        {children}
      </div>
    </section>
  );
}
