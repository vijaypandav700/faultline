const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const request = require("supertest");
const app = require("../src/app");
const User = require("../src/models/User");
const Incident = require("../src/models/Incident");

async function connect() {
  await mongoose.connect(process.env.TEST_MONGO_URI, {
    driverInfo: { name: "faultline-tests", version: "1.0.0" },
  });
  await mongoose.connection.dropDatabase(); // start clean
  await Incident.init(); // build the partial unique index
}

async function disconnect() {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}

async function clearDb() {
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
}

async function makeUser(role = "developer", email = `${role}@t.com`) {
  await User.create({
    name: role,
    email,
    passwordHash: await bcrypt.hash("password123", 4),
    role,
  });
  const res = await request(app)
    .post("/api/auth/login")
    .send({ email, password: "password123" });
  return { token: res.body.token, id: res.body.user.id };
}

const auth = (token) => ({ Authorization: `Bearer ${token}` });

module.exports = { app, connect, disconnect, clearDb, makeUser, auth };
