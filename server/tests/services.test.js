const request = require("supertest");
const {
  app,
  connect,
  disconnect,
  clearDb,
  makeUser,
  auth,
} = require("./helpers");

beforeAll(connect);
afterAll(disconnect);
beforeEach(clearDb);

describe("services", () => {
  test("admin creates a service", async () => {
    const admin = await makeUser("admin");
    const res = await request(app)
      .post("/api/services")
      .set(auth(admin.token))
      .send({ name: "Demo API", healthUrl: "http://localhost:4000/health" });
    expect(res.status).toBe(201);
    expect(res.body.service.status).toBe("unknown");
  });

  test.each([
    ["ftp url", "ftp://example.com/x"],
    ["cloud metadata ip", "http://169.254.169.254/latest"],
    ["private lan ip", "http://192.168.1.5/health"],
  ])("rejects %s with 400", async (_name, url) => {
    const admin = await makeUser("admin");
    const res = await request(app)
      .post("/api/services")
      .set(auth(admin.token))
      .send({ name: "Bad One", healthUrl: url });
    expect(res.status).toBe(400);
  });

  test("clients cannot set status or failureCount", async () => {
    const admin = await makeUser("admin");
    const created = await request(app)
      .post("/api/services")
      .set(auth(admin.token))
      .send({ name: "Demo API", healthUrl: "http://localhost:4000/health" });
    const res = await request(app)
      .patch(`/api/services/${created.body.service._id}`)
      .set(auth(admin.token))
      .send({ name: "Demo API 2", status: "down", failureCount: 9 });
    expect(res.status).toBe(200);
    expect(res.body.service.status).toBe("unknown");
    expect(res.body.service.failureCount).toBe(0);
  });

  test("bad id gives 400, unknown id gives 404", async () => {
    const admin = await makeUser("admin");
    const bad = await request(app)
      .patch("/api/services/abc")
      .set(auth(admin.token))
      .send({ name: "X Y" });
    expect(bad.status).toBe(400);
    const unknown = await request(app)
      .patch("/api/services/000000000000000000000000")
      .set(auth(admin.token))
      .send({ name: "X Y" });
    expect(unknown.status).toBe(404);
  });
});
