const Service = require("../models/Service");
const { checkHealthUrl } = require("../utils/urlSafety");
const Incident = require("../models/Incident");
const { findSuspects } = require("./suspects");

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

async function openIncident(service, failureType, now) {
  const firstFailedAt = service.firstFailedAt || now;
  const suspects = await findSuspects(service._id, firstFailedAt);
  try {
    await Incident.create({
      service: service._id,
      title: `${service.name} is down`,
      severity: "high",
      source: "auto",
      failureType,
      firstFailedAt,
      suspects: suspects.map((d) => d._id),
      timeline: [
        {
          action: "auto_opened",
          user: null,
          note: `Health check failed ${FAILURE_LIMIT} times in a row (${failureType})`,
        },
      ],
    });
    console.log(`[monitor] ${service.name}: incident opened`);
  } catch (err) {
    if (err.code === 11000) {
      // an unresolved incident already exists (manual or earlier): add a note, no duplicate
      await Incident.updateOne(
        { service: service._id, active: true },
        {
          $push: {
            timeline: {
              action: "monitor",
              user: null,
              note: `Monitor: health check failing (${failureType})`,
              time: now,
            },
          },
        },
      );
      console.log(
        `[monitor] ${service.name}: incident already active, note added`,
      );
      return;
    }
    throw err;
  }
}

async function checkOne(service) {
  const result = await probe(service.healthUrl);
  const now = new Date();

  if (result.ok) {
    if (service.status === "down") {
      await Incident.updateOne(
        { service: service._id, active: true },
        {
          $push: {
            timeline: {
              action: "recovered",
              user: null,
              note: "Health check is passing again. A person must still resolve this incident.",
              time: now,
            },
          },
        },
      );
    }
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

  // only on the exact third failure, so later failures never try again
  if (failureCount === FAILURE_LIMIT) {
    await openIncident(service, result.failureType, now);
  }
}

async function runChecks() {
  if (running) {
    console.log("[monitor] previous run still going, skipping");
    return;
  }
  running = true;
  try {
    const services = await Service.find();
    const results = await Promise.allSettled(services.map(checkOne));
    results.forEach((r, i) => {
      if (r.status === "rejected") {
        console.error(
          `[monitor] ${services[i].name} check failed:`,
          r.reason?.message,
        );
      }
    });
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
