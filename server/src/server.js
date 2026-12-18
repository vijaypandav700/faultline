require("dotenv").config();
const app = require("./app");
const connectDB = require("./config/db");
const { startMonitor } = require("./services/monitor");

const PORT = process.env.PORT || 5000;

(async () => {
  try {
    await connectDB(process.env.MONGO_URI);
    app.listen(PORT, () => {
      console.log(`API on port ${PORT}`);
      startMonitor();
    });
  } catch (err) {
    console.error("Startup failed:", err.message);
    process.exit(1);
  }
})();
