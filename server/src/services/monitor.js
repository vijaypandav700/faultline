const Service = require("../models/Service");
const { checkHealthUrl } = require("../utils/urlSafety");

const INTERVAL_MS = Number(process.env.MONITOR_INTERVAL_MS) || 30000;
const TIMEOUT_MS = 5000;
const FAILURE_LIMIT = 3;

let running = false;

// returns { ok: true } or { ok: false, failureType }
async function probe(url) {
  // re-check at request time, DB value could be old or edited
  if (checkHealthUrl(url)) return { ok: false, failureType: "network" };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      redirect: "manual",
    });
    res.body?.cancel().catch(() => {});
    if (res.status >= 200 && res.status < 300) return { ok: true };
    if (res.status >= 500) return { ok: false, failureType: "http_5xx" };
    return { ok: false, failureType: "http_other" };
  } catch (err) {
    if (err.name === "AbortError") return { ok: false, failureType: "timeout" };
    return { ok: false, failureType: "network" };
  } finally {
    clearTimeout(timer);
  }
}

async function checkOne(service) {
  const result = await probe(service.healthUrl);
  const now = new Date();

  if (result.ok) {
    await Service.updateOne(
      { _id: service._id },
      {
        status: "up",
        failureCount: 0,
        firstFailedAt: null,
        lastCheckedAt: now,
        lastHealthyAt: now,
      },
    );
    console.log(`[monitor] ${service.name}: ok`);
    return;
  }

  const failureCount = service.failureCount + 1;
  const update = { failureCount, lastCheckedAt: now };
  if (failureCount === 1) update.firstFailedAt = now;
  if (failureCount >= FAILURE_LIMIT) update.status = "down";
  await Service.updateOne({ _id: service._id }, update);
  console.log(
    `[monitor] ${service.name}: FAIL ${result.failureType} (${failureCount}/${FAILURE_LIMIT})`,
  );
  // C21: open incident here when failureCount reaches FAILURE_LIMIT
}

async function runChecks() {
  if (running) {
    console.log("[monitor] previous run still going, skipping");
    return;
  }
  running = true;
  try {
    const services = await Service.find();
    await Promise.allSettled(services.map(checkOne));
  } catch (err) {
    console.error("[monitor] run failed:", err.message);
  } finally {
    running = false;
  }
}

function startMonitor() {
  console.log(`[monitor] started, every ${INTERVAL_MS / 1000}s`);
  runChecks();
  return setInterval(runChecks, INTERVAL_MS);
}

module.exports = { startMonitor, runChecks, probe };
