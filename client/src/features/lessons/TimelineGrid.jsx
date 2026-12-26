const START_MIN = 6 * 60; // 06:00 IST
const TOTAL_MIN = 14 * 60; // 06:00 -> 20:00 IST
const HOURS = [6, 8, 10, 12, 14, 16, 18, 20];

const istDateKey = (iso) => {
  const d = new Date(new Date(iso).getTime() + 5.5 * 60 * 60 * 1000);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(
    d.getUTCDate()
  ).padStart(2, '0')}`;
};

const istMinuteOfDay = (iso) => {
  const d = new Date(new Date(iso).getTime() + 5.5 * 60 * 60 * 1000);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
};

const formatTime = (iso) =>
  new Date(iso).toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
  });

export default function TimelineGrid({ date, instructors, lessons, blocks = [] }) {
  const activeLessons = lessons.filter(
    (l) => l.status !== 'cancelled' && istDateKey(l.startAt) === date
  );
  const activeBlocks = blocks.filter(
    (b) => b.targetType === 'instructor' && istDateKey(b.startAt) === date
  );

  if (instructors.length === 0) {
    return <p className="py-8 text-center text-sm text-slate-500">No instructors available.</p>;
  }

  return (
    <div className="space-y-3 overflow-x-auto pb-2">
      <div className="min-w-[680px]">
        {/* Hour ruler */}
        <div className="mb-2 grid grid-cols-[150px_1fr] items-center gap-3">
          <span className="text-xs font-semibold tracking-wide text-slate-400 uppercase">
            Instructor
          </span>
          <div className="relative h-5">
            {HOURS.map((h) => {
              const left = (((h * 60 - START_MIN) / TOTAL_MIN) * 100).toFixed(2);
              return (
                <span
                  key={h}
                  style={{ left: `${left}%` }}
                  className="absolute -translate-x-1/2 text-[11px] font-medium text-slate-400"
                >
                  {h === 12 ? '12p' : h > 12 ? `${h - 12}p` : `${h}a`}
                </span>
              );
            })}
          </div>
        </div>

        {/* Instructor rows */}
        <div className="space-y-2.5">
          {instructors.map((inst) => {
            const rowLessons = activeLessons.filter(
              (l) => String(l.instructor?._id) === String(inst._id)
            );
            const rowBlocks = activeBlocks.filter(
              (b) => String(b.instructor?._id) === String(inst._id)
            );
            return (
              <div
                key={inst._id}
                className="grid grid-cols-[150px_1fr] items-center gap-3 rounded-xl border border-navy-100 bg-navy-50/30 p-2.5"
              >
                <div className="truncate">
                  <p className="truncate text-sm font-bold text-navy-900">{inst.name}</p>
                  <p className="text-[11px] text-slate-500">
                    {rowLessons.length} lesson{rowLessons.length === 1 ? '' : 's'}
                  </p>
                </div>
                <div className="relative h-12 rounded-lg border border-navy-100 bg-white">
                  {/* subtle 2-hr gridlines */}
                  {HOURS.slice(1, -1).map((h) => (
                    <span
                      key={h}
                      style={{ left: `${(((h * 60 - START_MIN) / TOTAL_MIN) * 100).toFixed(2)}%` }}
                      className="absolute top-0 bottom-0 w-px bg-navy-50"
                    />
                  ))}

                  {rowBlocks.map((b) => {
                    const start = Math.max(START_MIN, istMinuteOfDay(b.startAt));
                    const end = Math.min(START_MIN + TOTAL_MIN, istMinuteOfDay(b.endAt));
                    const left = ((start - START_MIN) / TOTAL_MIN) * 100;
                    const width = Math.max(2, ((end - start) / TOTAL_MIN) * 100);
                    return (
                      <div
                        key={b._id}
                        title={`Blocked: ${b.reason} (${formatTime(b.startAt)}–${formatTime(b.endAt)})`}
                        style={{ left: `${left}%`, width: `${width}%` }}
                        className="absolute top-1.5 bottom-1.5 flex items-center overflow-hidden rounded-md border border-amber-300 bg-amber-100 px-1.5 text-[10px] font-semibold text-amber-900"
                      >
                        <span className="truncate">{b.reason}</span>
                      </div>
                    );
                  })}

                  {rowLessons.map((l) => {
                    const start = Math.max(START_MIN, istMinuteOfDay(l.startAt));
                    const end = Math.min(START_MIN + TOTAL_MIN, istMinuteOfDay(l.endAt));
                    const left = ((start - START_MIN) / TOTAL_MIN) * 100;
                    const width = Math.max(3, ((end - start) / TOTAL_MIN) * 100);
                    const done = l.status === 'completed';
                    return (
                      <div
                        key={l._id}
                        title={`${l.learner?.name} · ${l.vehicleType} (${l.vehicle?.name}) · ${formatTime(l.startAt)}–${formatTime(l.endAt)}`}
                        style={{ left: `${left}%`, width: `${width}%` }}
                        className={`absolute top-1.5 bottom-1.5 flex items-center overflow-hidden rounded-md px-1.5 text-[10px] font-semibold text-white shadow-xs transition hover:z-10 hover:scale-[1.03] ${
                          done ? 'bg-emerald-600' : 'bg-navy-700'
                        }`}
                      >
                        <span className="truncate">{l.learner?.name?.split(' ')[0]}</span>
                      </div>
                    );
                  })}

                  {rowLessons.length === 0 && rowBlocks.length === 0 && (
                    <span className="flex h-full items-center justify-center text-[11px] text-slate-300">
                      All slots open
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-4 text-[11px] text-slate-500">
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-sm bg-navy-700" /> Booked lesson
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-sm bg-emerald-600" /> Completed
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-sm border border-amber-300 bg-amber-100" /> Leave / Block
          </span>
        </div>
      </div>
    </div>
  );
}
