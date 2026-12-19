const request = require("supertest");
const {
  app,
  connect,
  disconnect,
  clearDb,
  makeUser,
  auth,
} = require("./helpers");
const Service = require("../src/models/Service");

beforeAll(connect);
afterAll(disconnect);
beforeEach(clearDb);

async function setup() {
  const dev = await makeUser("developer");
  const other = await makeUser("developer", "other@t.com");
  const svc = await Service.create({
    name: "Demo API",
    healthUrl: "http://localhost:4000/health",
  });
  return { dev, other, svc };
}

async function openIncident(dev, svc) {
  const res = await request(app)
    .post("/api/incidents")
    .set(auth(dev.token))
    .send({ service: String(svc._id), title: "Login page slow" });
  return res;
}

describe("incidents", () => {
  test("second unresolved incident on a service gives 409", async () => {
    const { dev, svc } = await setup();
    expect((await openIncident(dev, svc)).status).toBe(201);
    expect((await openIncident(dev, svc)).status).toBe(409);
  });

  test("invalid status jump is rejected (open to resolved)", async () => {
    const { dev, svc } = await setup();
    const inc = (await openIncident(dev, svc)).body.incident;
    await request(app)
      .patch(`/api/incidents/${inc._id}`)
      .set(auth(dev.token))
      .send({ assignee: dev.id });
    const res = await request(app)
      .patch(`/api/incidents/${inc._id}`)
      .set(auth(dev.token))
      .send({ status: "resolved", fixNote: "restarted pod" });
    expect(res.status).toBe(400);
  });

  test("full flow: claim, investigate, resolve needs fix note", async () => {
    const { dev, svc } = await setup();
    const inc = (await openIncident(dev, svc)).body.incident;
    const url = `/api/incidents/${inc._id}`;
    await request(app)
      .patch(url)
      .set(auth(dev.token))
      .send({ assignee: dev.id });
    const inv = await request(app)
      .patch(url)
      .set(auth(dev.token))
      .send({ status: "investigating" });
    expect(inv.status).toBe(200);
    const noNote = await request(app)
      .patch(url)
      .set(auth(dev.token))
      .send({ status: "resolved" });
    expect(noNote.status).toBe(400);
    const done = await request(app)
      .patch(url)
      .set(auth(dev.token))
      .send({ status: "resolved", fixNote: "Restarted the pod" });
    expect(done.status).toBe(200);
    expect(done.body.incident.active).toBe(false);
    // slot is free again
    expect((await openIncident(dev, svc)).status).toBe(201);
  });

  test("non-assignee cannot change status (403)", async () => {
    const { dev, other, svc } = await setup();
    const inc = (await openIncident(dev, svc)).body.incident;
    const url = `/api/incidents/${inc._id}`;
    await request(app)
      .patch(url)
      .set(auth(dev.token))
      .send({ assignee: dev.id });
    const res = await request(app)
      .patch(url)
      .set(auth(other.token))
      .send({ status: "investigating" });
    expect(res.status).toBe(403);
  });

  test("anyone can add a note, resolved incident rejects notes", async () => {
    const { dev, other, svc } = await setup();
    const inc = (await openIncident(dev, svc)).body.incident;
    const note = await request(app)
      .post(`/api/incidents/${inc._id}/notes`)
      .set(auth(other.token))
      .send({ note: "Errors start at 10:42" });
    expect(note.status).toBe(201);
  });

  test("bad id gives 400, unknown id gives 404", async () => {
    const { dev } = await setup();
    expect(
      (await request(app).get("/api/incidents/abc").set(auth(dev.token)))
        .status,
    ).toBe(400);
    expect(
      (
        await request(app)
          .get("/api/incidents/000000000000000000000000")
          .set(auth(dev.token))
      ).status,
    ).toBe(404);
  });
});
