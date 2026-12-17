const net = require("net");

function stripBrackets(host) {
  return host.replace(/^\[|\]$/g, "").toLowerCase();
}

function isLocalhost(host) {
  return host === "localhost" || host === "127.0.0.1" || host === "::1";
}

function isPrivateHost(host) {
  if (host === "localhost" || host.endsWith(".localhost")) return true;
  if (host.endsWith(".local") || host.endsWith(".internal")) return true;
  if (net.isIPv4(host)) {
    const [a, b] = host.split(".").map(Number);
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    );
  }
  if (net.isIPv6(host)) {
    return host === "::1" || host === "::" || /^(fc|fd|fe80)/.test(host);
  }
  return false;
}

// returns an error message string, or null if the URL is safe
function checkHealthUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    return "Invalid URL";
  }
  if (!["http:", "https:"].includes(url.protocol)) {
    return "Only http and https URLs are allowed";
  }
  const host = stripBrackets(url.hostname);
  if (isPrivateHost(host)) {
    const allowDemo =
      process.env.ALLOW_LOCALHOST_HEALTH === "true" && isLocalhost(host);
    if (!allowDemo) return "Private or internal addresses are not allowed";
  }
  return null;
}

module.exports = { checkHealthUrl };
