require("dotenv").config();
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const User = require("./models/User");

async function seed() {
  await mongoose.connect(process.env.MONGO_URI);

  const email = process.env.SEED_ADMIN_EMAIL || "admin@faultline.dev";
  const password = process.env.SEED_ADMIN_PASSWORD || "Admin@12345";

  const existing = await User.findOne({ email });
  if (existing) {
    console.log("Admin already exists:", email);
  } else {
    await User.create({
      name: "Admin",
      email,
      passwordHash: await bcrypt.hash(password, 10),
      role: "admin",
    });
    console.log("Admin created:", email);
  }

  const devEmail = process.env.SEED_DEV_EMAIL || "dev@faultline.dev";
  const devPassword = process.env.SEED_DEV_PASSWORD || "Developer@123";
  if (!(await User.findOne({ email: devEmail }))) {
    await User.create({
      name: "Demo Developer",
      email: devEmail,
      passwordHash: await bcrypt.hash(devPassword, 10),
      role: "developer",
    });
    console.log("Developer created:", devEmail);
  } else {
    console.log("Developer already exists:", devEmail);
  }

  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error("Seed failed:", err.message);
  process.exit(1);
});
