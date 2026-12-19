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
});
