import fs from "node:fs";
import assert from "node:assert/strict";

const app = fs.readFileSync(new URL("../../app.js", import.meta.url), "utf8");
const supabase = fs.readFileSync(new URL("../../supabase.js", import.meta.url), "utf8");

assert.match(app, /function nxEscape\(s\)/, "app.js must provide an HTML escaping helper");
assert.match(supabase, /function nxEscape\(s\)/, "supabase.js must provide an HTML escaping helper");

const requiredEscapedExpressions = [
  ["app.js", app, "nxEscape(connection.id)"],
  ["app.js", app, "nxEscape(connection.display_name || provider.name)"],
  ["app.js", app, "nxEscape(status.callback_url)"],
  ["app.js", app, "nxEscape(channel.id)"],
  ["app.js", app, "nxEscape(channel.name)"],
  ["app.js", app, "nxEscape(nxSession.user.email || prefs.email_address || \"\")"],
  ["app.js", app, "nxEscape(item.channel)"],
  ["app.js", app, "nxEscape(item.event_type)"],
  ["app.js", app, "nxEscape(item.status)"],
  ["app.js", app, "nxEscape(item.last_error)"],
  ["supabase.js", supabase, "nxEscape(x.name)"],
  ["supabase.js", supabase, "nxEscape(x.id)"],
  ["supabase.js", supabase, "nxEscape(e.event_type)"],
  ["supabase.js", supabase, "nxEscape(e.message)"],
  ["supabase.js", supabase, "nxEscape(value==null?\"—\":typeof value===\"object\"?JSON.stringify(value):value)"]
];

for (const [file, source, expression] of requiredEscapedExpressions) {
  assert.ok(source.includes(expression), file + " is missing the expected escaped dynamic expression: " + expression);
}

console.log("HTML injection audit passed: all reviewed user/database-controlled innerHTML values are escaped.");
