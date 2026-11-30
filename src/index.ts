import { CronJob } from "cron";
import { backup } from "./backup.js";
import { env } from "./env.js";

console.log("NodeJS Version: " + process.version);

// Ping a monitoring URL (Healthchecks.io: "", "/start", "/fail").
// Never throws; a failed ping must not affect the backup itself.
const ping = async (suffix: string) => {
  if (!env.HEALTHCHECK_URL) return;
  try {
    const res = await fetch(env.HEALTHCHECK_URL + suffix, {
      method: "POST",
      signal: AbortSignal.timeout(10000),
    });
    console.log(`Healthcheck ping${suffix || " /success"}: HTTP ${res.status}`);
  } catch (error) {
    console.error(`Healthcheck ping${suffix || " /success"} failed: `, error);
  }
}

const tryBackup = async () => {
  await ping("/start");
  try {
    await backup();
  } catch (error) {
    console.error("Error while running backup: ", error);
    await ping("/fail");
    process.exit(1);
  }
  await ping("");
}

if (env.RUN_ON_STARTUP || env.SINGLE_SHOT_MODE) {
  console.log("Running on start backup...");

  await tryBackup();

  if (env.SINGLE_SHOT_MODE) {
    console.log("Database backup complete, exiting...");
    process.exit(0);
  }
}

const job = new CronJob(env.BACKUP_CRON_SCHEDULE, async () => {
  await tryBackup();
});

job.start();

console.log("Backup cron scheduled...");
