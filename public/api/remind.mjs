// GET /api/remind: sends the morning notification to everyone whose chosen hour it is. Vercel calls this once an
// hour, as 24 daily jobs (see vercel.json), because the free plan runs each job once a day at most.
import { database, fromVercel, remindAll } from './_push.mjs';

export async function GET(request) {
  if (!fromVercel(request)) return new Response('Not for you', { status: 401 });
  const db = database();
  return Response.json(db ? await remindAll({ db }) : { sent: 0 });
}
