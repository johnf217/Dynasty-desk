// Notes who scored when, every five minutes while NFL games are on, for the faces on the win chart (v42).
// Netlify runs this by itself; there's nothing to set up. Most runs find no game on and stop right away.
// The work is in mfl.mjs (recordGames).
import { recordGames } from "./mfl.mjs";

export const config = { schedule: "*/5 * * * *" };

export default async () => {
  try { console.log(await recordGames()); } catch (e) { console.log(`Couldn't take notes this time: ${e.message}`); }
};
