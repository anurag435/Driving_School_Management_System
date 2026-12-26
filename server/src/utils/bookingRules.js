export const SLOT_MINUTES = 15;
export const SLOT_MS = SLOT_MINUTES * 60 * 1000;
export const OPEN_MINUTE = 6 * 60; // 06:00 IST
export const CLOSE_MINUTE = 20 * 60; // 20:00 IST
export const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000; // Asia/Kolkata (UTC+05:30)
export const CANCEL_GRACE_MS = 3 * 60 * 60 * 1000; // 3 hours

export const DURATION_BY_TYPE = {
  car: 45,
  scooter: 30,
};

export function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

export function getIstParts(date) {
  const shifted = new Date(date.getTime() + IST_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = shifted.getUTCMonth();
  const day = shifted.getUTCDate();
  const hour = shifted.getUTCHours();
  const minute = shifted.getUTCMinutes();
  const second = shifted.getUTCSeconds();
  const ms = shifted.getUTCMilliseconds();
  return {
    year,
    month,
    day,
    dateKey: `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    minuteOfDay: hour * 60 + minute,
    second,
    ms,
  };
}

export function istDateRange(dateKey) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey || '');
  if (!match) throw httpError(400, 'Date must be in YYYY-MM-DD format');
  const [, y, m, d] = match.map(Number);
  const utcMidnight = Date.UTC(y, m - 1, d, 0, 0, 0, 0);
  const start = new Date(utcMidnight - IST_OFFSET_MS + OPEN_MINUTE * 60 * 1000);
  const end = new Date(utcMidnight - IST_OFFSET_MS + CLOSE_MINUTE * 60 * 1000);
  return { start, end, utcMidnight };
}

export function parseAndValidateWindow(startAtInput, vehicleType, durationOverride) {
  const defaultDuration = DURATION_BY_TYPE[vehicleType];
  if (!defaultDuration) {
    throw httpError(400, 'Vehicle type must be car or scooter');
  }

  const durationMinutes =
    [30, 45, 60].includes(Number(durationOverride)) ? Number(durationOverride) : defaultDuration;

  const startAt = new Date(startAtInput);
  if (Number.isNaN(startAt.getTime())) {
    throw httpError(400, 'Invalid lesson start time');
  }

  const parts = getIstParts(startAt);
  if (parts.second !== 0 || parts.ms !== 0 || parts.minuteOfDay % SLOT_MINUTES !== 0) {
    throw httpError(400, 'Lessons must start on a 15-minute boundary (:00, :15, :30, :45)');
  }

  const endMinuteOfDay = parts.minuteOfDay + durationMinutes;
  if (parts.minuteOfDay < OPEN_MINUTE || endMinuteOfDay > CLOSE_MINUTE) {
    const latestMin = CLOSE_MINUTE - durationMinutes;
    const latestH = Math.floor(latestMin / 60);
    const latestM = String(latestMin % 60).padStart(2, '0');
    const lastLabel = `${latestH > 12 ? latestH - 12 : latestH}:${latestM} PM`;
    throw httpError(
      400,
      `Lessons must fit between 6:00 AM and 8:00 PM IST (this lesson lasts ${durationMinutes} min; latest start ${lastLabel})`
    );
  }

  if (startAt.getTime() < Date.now()) {
    throw httpError(400, 'Cannot book or move a lesson into the past');
  }

  const endAt = new Date(startAt.getTime() + durationMinutes * 60 * 1000);
  return { startAt, endAt, durationMinutes };
}

export function buildSlotDocs({ lessonId, instructorId, vehicleId, startAt, durationMinutes }) {
  const count = durationMinutes / SLOT_MINUTES;
  const docs = [];
  for (let i = 0; i < count; i++) {
    docs.push({
      lesson: lessonId,
      instructor: instructorId,
      vehicle: vehicleId,
      startAt: new Date(startAt.getTime() + i * SLOT_MS),
    });
  }
  return docs;
}

export function formatTimeIst(date) {
  const { minuteOfDay } = getIstParts(date);
  const h = String(Math.floor(minuteOfDay / 60)).padStart(2, '0');
  const m = String(minuteOfDay % 60).padStart(2, '0');
  return `${h}:${m}`;
}
