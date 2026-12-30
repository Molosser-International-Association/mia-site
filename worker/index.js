// MIA site Worker.
// Static pages are served straight from the assets folder; this script only runs for /api/*.
// POST /api/contact: validate the fields, check Turnstile, email the message to the MIA inbox.
// Nothing is stored.

const LIMITS = { name: 100, email: 200, topic: 60, event: 120, registration: 40, message: 5000 };
const TOPICS = ["Registration", "Confirmation events", "Verifying a dog", "Ethics concern", "Other"];
const EMAIL_RE = /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/contact") {
      if (request.method !== "POST") {
        return new Response("Method not allowed", { status: 405, headers: { Allow: "POST" } });
      }
      return handleContact(request, env, url);
    }
    if (url.pathname.startsWith("/api/")) {
      return new Response("Not found", { status: 404 });
    }
    return env.ASSETS.fetch(request);
  },
};

async function handleContact(request, env, url) {
  const goTo = (page) => Response.redirect(new URL(page, url.origin).toString(), 303);
  // The reason shows up in the Worker's logs; visitors only see the error page.
  // Never log the visitor's details here.
  const fail = (reason) => {
    console.error(`Contact form: ${reason}`);
    return goTo("/contact/error/");
  };

  let form;
  try {
    form = await request.formData();
  } catch {
    return fail("unreadable form data");
  }

  // Honeypot: real people never see or fill this field.
  if (clean(form.get("company"))) return goTo("/contact/sent/");

  const fields = {
    name: oneLine(form.get("name")).slice(0, LIMITS.name),
    email: oneLine(form.get("email")).slice(0, LIMITS.email),
    topic: oneLine(form.get("topic")).slice(0, LIMITS.topic),
    event: oneLine(form.get("event")).slice(0, LIMITS.event),
    registration: oneLine(form.get("registration")).slice(0, LIMITS.registration),
    message: clean(form.get("message")).slice(0, LIMITS.message),
  };
  if (!fields.name || !EMAIL_RE.test(fields.email) || !fields.message || !TOPICS.includes(fields.topic)) {
    return fail("missing or invalid field");
  }

  if (!env.TURNSTILE_SECRET) return fail("TURNSTILE_SECRET is not set");
  if (!env.CONTACT_TO) return fail("CONTACT_TO is not set");

  const problem = await turnstileProblem(form.get("cf-turnstile-response"), request, env, url);
  if (problem) return fail(problem);

  const lines = [`Name: ${fields.name}`, `Email: ${fields.email}`, `Topic: ${fields.topic}`];
  if (fields.event) lines.push(`Event: ${fields.event}`);
  if (fields.registration) lines.push(`Registration number: ${fields.registration}`);
  lines.push("", fields.message, "", "--",
    `Sent from the contact form on ${url.hostname}. Reply to this email to answer ${fields.name}.`);

  try {
    await env.CONTACT_EMAIL.send({
      from: env.CONTACT_FROM,
      to: env.CONTACT_TO,
      replyTo: fields.email,
      subject: `[MIA website] ${fields.topic}: ${fields.name}`,
      text: lines.join("\n"),
    });
  } catch (err) {
    return fail(`email not sent (${err?.code || "no code"})`);
  }
  return goTo("/contact/sent/");
}

// Returns null when the visitor passed, or the reason they didn't.
async function turnstileProblem(token, request, env, url) {
  if (!token) return "no Turnstile token";
  const body = new FormData();
  body.append("secret", env.TURNSTILE_SECRET);
  body.append("response", String(token));
  const ip = request.headers.get("CF-Connecting-IP");
  if (ip) body.append("remoteip", ip);

  let result;
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body });
    result = await res.json();
  } catch {
    return "Turnstile could not be reached";
  }
  if (!result.success) return `Turnstile rejected the token (${(result["error-codes"] || []).join(", ")})`;
  // The token must come from the same address the form was posted to.
  if (result.hostname !== url.hostname) return "Turnstile hostname does not match";
  return null;
}

function clean(value) {
  return typeof value === "string" ? value.trim() : "";
}

// Single-line fields: no line breaks, so they can't inject extra email headers.
function oneLine(value) {
  return clean(value).replace(/[\r\n]+/g, " ");
}
