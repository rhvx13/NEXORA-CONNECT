import re

p = "supabase.js"
s = open(p, encoding="utf-8").read()
old = "sb_publishable_T3tUbLp25AUUuWWO25CbOw_iw6YDWN2"
new = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVlZGp2ZW5pcmxscGN3YWFzYmpuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcxMTIwMzEsImV4cCI6MjExMjY4ODAzMX0.2FYRkMz1N85Mnl6n8QfZ3PTAIRT98SkqGAoUYEeFKvw"
assert s.count(old) == 1, s.count(old)
open(p, "w", encoding="utf-8").write(s.replace(old, new))

p = "scripts/smoke-check.mjs"
s = open(p, encoding="utf-8").read()
old1 = 'check(/sb_publishable_[A-Za-z0-9_-]+/.test(supabase), "Expected a Supabase publishable browser key.");'
new1 = '''const nxKeyMatch = supabase.match(/const NX_KEY = ["']([^"']+)["']/);
const nxKey = nxKeyMatch ? nxKeyMatch[1] : "";
let nxKeyIsPublic = /^sb_publishable_[A-Za-z0-9_-]+$/.test(nxKey);
if (!nxKeyIsPublic && /^[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+$/.test(nxKey)) {
  try {
    const payload = JSON.parse(Buffer.from(nxKey.split(".")[1], "base64url").toString("utf8"));
    nxKeyIsPublic = payload.role === "anon";
  } catch {
    nxKeyIsPublic = false;
  }
}
check(nxKeyIsPublic, "Expected a public Supabase browser key (publishable key or legacy anon client key).");'''
assert s.count(old1) == 1
s = s.replace(old1, new1)
lines = s.split("\n")
for i, line in enumerate(lines):
    if "Browser Supabase configuration must use a publishable key" in line:
        lines[i] = 'check(nxKeyIsPublic && !/sb_secret_|service_role/i.test(nxKey), "Browser Supabase configuration must use a public client key, not a privileged secret.");'
        break
else:
    raise SystemExit("second assertion not found")
open(p, "w", encoding="utf-8").write("\n".join(lines))
print("patched")
