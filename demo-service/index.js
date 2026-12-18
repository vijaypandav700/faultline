const express = require("express");

const app = express();
const PORT = process.env.PORT || 4000;

// up | error | timeout
let mode = "up";

app.get("/health", (req, res) => {
  if (mode === "up") return res.json({ status: "ok" });
  if (mode === "error") return res.status(500).json({ status: "down" });
  // timeout: never answer, caller must give up
});

app.get("/status", (req, res) => res.json({ mode }));

// POST /toggle           -> up becomes error, error/timeout becomes up
// POST /toggle?mode=timeout -> up becomes timeout
app.post("/toggle", (req, res) => {
  if (mode !== "up") {
    mode = "up";
  } else {
    mode = req.query.mode === "timeout" ? "timeout" : "error";
  }
  console.log("mode is now", mode);
  res.json({ mode });
});

app.listen(PORT, () => console.log(`Demo service on port ${PORT}`));
