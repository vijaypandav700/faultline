const { connect, disconnect, clearDb } = require("./helpers");
const Service = require("../src/models/Service");
const Incident = require("../src/models/Incident");
const Deployment = require("../src/models/Deployment");
const User = require("../src/models/User");
const { runChecks } = require("../src/services/monitor");

beforeAll(connect);
afterAll(disconnect);
beforeEach(clearDb);

async function deadService() {
  return Service.create({
    name: "Dead API",
    healthUrl: "http://localhost:59999/health",
  });
}

describe("monitor", () => {
  test("two failures open nothing, third opens exactly one, later failures add no duplicate", async () => {
    const svc = await deadService();

    await runChecks();
    await runChecks();
    expect(await Incident.countDocuments()).toBe(0);
    expect((await Service.findById(svc._id)).status).not.toBe("down");

    await runChecks();
    expect(await Incident.countDocuments()).toBe(1);
    expect((await Service.findById(svc._id)).status).toBe("down");

    await runChecks();
    await runChecks();
    expect(await Incident.countDocuments()).toBe(1);

    const inc = await Incident.findOne();
    expect(inc.source).toBe("auto");
    expect(inc.failureType).toBe("network");
    expect(inc.firstFailedAt).toBeTruthy();
  });

  test("suspects: only this service's deployments inside the 60 minute window", async () => {
    const svc = await deadService();
    const other = await Service.create({
      name: "Other",
      healthUrl: "http://localhost:59998/health",
    });
    const user = await User.create({
      name: "U",
      email: "u@t.com",
      passwordHash: "x",
    });
    const mk = (service, sha, minutesAgo) =>
      Deployment.create({
        service: service._id,
        commitSha: sha,
        deployedBy: user._id,
        deployedAt: new Date(Date.now() - minutesAgo * 60000),
      });

    await mk(svc, "inwin111", 20);
    await mk(svc, "inwin222", 5);
    await mk(svc, "toooold1", 180); // outside the window
    await mk(other, "othersvc", 5); // another service

    await runChecks();
    await runChecks();
    await runChecks();

    const inc = await Incident.findOne({ service: svc._id }).populate(
      "suspects",
    );
    const shas = inc.suspects.map((d) => d.commitSha);
    expect(shas).toEqual(["inwin222", "inwin111"]); // newest first
  });

  test("no deployments gives an empty suspect list", async () => {
    await deadService();
    await runChecks();
    await runChecks();
    await runChecks();
    const inc = await Incident.findOne();
    expect(inc.suspects).toHaveLength(0);
  });

  const http = require("http");

  function startHealthServer() {
    let status = 200;
    const server = http.createServer((req, res) => {
      res.statusCode = status;
      res.end("x");
    });
    return new Promise((resolve) =>
      server.listen(0, "127.0.0.1", () =>
        resolve({
          url: `http://127.0.0.1:${server.address().port}/health`,
          setStatus: (s) => (status = s),
          close: () => new Promise((r) => server.close(r)),
        }),
      ),
    );
  }

  test("recovery adds a note, keeps incident open, resets counters", async () => {
    const hs = await startHealthServer();
    hs.setStatus(500);
    const svc = await Service.create({ name: "Flaky", healthUrl: hs.url });
    await runChecks();
    await runChecks();
    await runChecks();
    expect((await Incident.findOne()).failureType).toBe("http_5xx");

    hs.setStatus(200);
    await runChecks();

    const inc = await Incident.findOne();
    expect(inc.active).toBe(true);
    expect(inc.status).toBe("open");
    expect(inc.timeline.filter((t) => t.action === "recovered")).toHaveLength(
      1,
    );
    const after = await Service.findById(svc._id);
    expect(after.status).toBe("up");
    expect(after.failureCount).toBe(0);
    expect(after.firstFailedAt).toBeNull();
    await hs.close();
  });

  test("manual active incident gets a monitor note, no duplicate", async () => {
    const svc = await deadService();
    await Incident.create({
      service: svc._id,
      title: "Manual one",
      source: "manual",
    });
    await runChecks();
    await runChecks();
    await runChecks();
    await runChecks();
    await runChecks();
    expect(await Incident.countDocuments()).toBe(1);
    const inc = await Incident.findOne();
    expect(inc.timeline.filter((t) => t.action === "monitor")).toHaveLength(1);
  });

  test("5xx and 404 map to different failure types", async () => {
    const hs = await startHealthServer();
    hs.setStatus(404);
    await Service.create({ name: "NotFound", healthUrl: hs.url });
    await runChecks();
    await runChecks();
    await runChecks();
    expect((await Incident.findOne()).failureType).toBe("http_other");
    await hs.close();
  });
});
