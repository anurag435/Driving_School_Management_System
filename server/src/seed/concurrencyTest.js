// Fires 5 simultaneous POST /api/lessons requests for the exact same slot.
// Expected proof: exactly 1 succeeds (201) and 4 fail (409 Conflict).
// Requires the server to be running on http://127.0.0.1:5000.

const BASE = 'http://127.0.0.1:5000/api';

const postJson = async (path, body, token) => {
  const res = await fetch(BASE + path, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  return { status: res.status, data: await res.json().catch(() => null) };
};

const login = await postJson('/auth/demo-login', { role: 'owner' });
if (login.status !== 200) {
  console.error('Could not log in. Is the server running on port 5000?', login);
  process.exit(1);
}
const token = login.data.token;

const metaRes = await fetch(`${BASE}/lessons/meta`, {
  headers: { Authorization: `Bearer ${token}` },
});
const meta = await metaRes.json();

const learner =
  meta.learners.find((l) => (l.lessonsTotal || 0) - (l.lessonsUsed || 0) >= 5) || meta.learners[0];
const instructor = meta.instructors[0];
const vehicle = meta.vehicles.find((v) => v.type === 'car');

const targetDate = new Date(Date.now() + 21 * 24 * 60 * 60 * 1000 + 5.5 * 60 * 60 * 1000)
  .toISOString()
  .slice(0, 10);
const startAt = `${targetDate}T11:00:00+05:30`;

console.log(`Firing 5 concurrent bookings for ${startAt} (${instructor.name}, ${vehicle.name})...`);

const results = await Promise.all(
  Array.from({ length: 5 }, (_, idx) =>
    postJson(
      '/lessons',
      {
        learnerId: learner._id,
        instructorId: instructor._id,
        vehicleId: vehicle._id,
        startAt,
        notes: `Concurrency stress test #${idx + 1}`,
      },
      token
    )
  )
);

results.forEach((r, i) => {
  console.log(`  Request #${i + 1}: HTTP ${r.status} — ${r.status === 201 ? 'BOOKED' : r.data?.message}`);
});

const winners = results.filter((r) => r.status === 201);
const conflicts = results.filter((r) => r.status === 409);

console.log(`\nSummary: ${winners.length} booked (201), ${conflicts.length} rejected (409 Conflict).`);

// Clean up winning booking (> 3h ahead so lessonsUsed stays unchanged)
for (const w of winners) {
  await postJson(`/lessons/${w.data._id}/cancel`, {}, token);
  console.log(`Cleaned up test booking ${w.data._id} (slots released, credit retained).`);
}

if (winners.length !== 1 || conflicts.length !== 4) {
  process.exit(1);
}
console.log('PASS: Zero double-bookings under concurrent load!');
