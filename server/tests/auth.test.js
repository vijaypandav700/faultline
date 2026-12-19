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

describe("auth", () => {
  test("register creates a developer even if role admin is sent", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Sneaky",
        email: "s@t.com",
        password: "password123",
        role: "admin",
      });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe("developer");
    expect(res.body.user.passwordHash).toBeUndefined();
  });

  test("register rejects invalid input with 400", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ name: "A", email: "bad", password: "123" });
    expect(res.status).toBe(400);
    expect(res.body.errors.length).toBeGreaterThan(0);
  });

  test("duplicate email gives 409", async () => {
    const body = { name: "Dev One", email: "d@t.com", password: "password123" };
    await request(app).post("/api/auth/register").send(body);
    const res = await request(app).post("/api/auth/register").send(body);
    expect(res.status).toBe(409);
  });

  test("wrong password gives 401", async () => {
    await makeUser("developer", "d@t.com");
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "d@t.com", password: "wrongpass1" });
    expect(res.status).toBe(401);
  });

  test("missing token gives 401", async () => {
    const res = await request(app).get("/api/services");
    expect(res.status).toBe(401);
  });

  test("developer cannot create a service (403)", async () => {
    const dev = await makeUser("developer");
    const res = await request(app)
      .post("/api/services")
      .set(auth(dev.token))
      .send({ name: "Svc One", healthUrl: "http://localhost:4000/health" });
    expect(res.status).toBe(403);
  });
});
