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

describe("deployments", () => {
  test("records and lists a deployment", async () => {
    const dev = await makeUser("developer");
    const svc = await Service.create({
      name: "Demo API",
      healthUrl: "http://localhost:4000/health",
    });
    const post = await request(app)
      .post(`/api/services/${svc._id}/deployments`)
      .set(auth(dev.token))
      .send({ commitSha: "good1234", message: "valid deploy" });
    expect(post.status).toBe(201);
    const list = await request(app)
      .get(`/api/services/${svc._id}/deployments`)
      .set(auth(dev.token));
    expect(list.status).toBe(200);
    expect(list.body).toHaveLength(1);
  });

  test.each([
    ["number sha", { commitSha: 123 }],
    ["too long sha", { commitSha: "a".repeat(500) }],
    ["bad date", { commitSha: "good1234", deployedAt: "abc" }],
  ])("rejects %s with 400", async (_n, body) => {
    const dev = await makeUser("developer");
    const svc = await Service.create({
      name: "Demo API",
      healthUrl: "http://localhost:4000/health",
    });
    const res = await request(app)
      .post(`/api/services/${svc._id}/deployments`)
      .set(auth(dev.token))
      .send(body);
    expect(res.status).toBe(400);
  });

  test("unknown service gives 404, bad id gives 400", async () => {
    const dev = await makeUser("developer");
    const unknown = await request(app)
      .get("/api/services/000000000000000000000000/deployments")
      .set(auth(dev.token));
    expect(unknown.status).toBe(404);
    const bad = await request(app)
      .get("/api/services/abc/deployments")
      .set(auth(dev.token));
    expect(bad.status).toBe(400);
  });
});
