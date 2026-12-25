import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../../", import.meta.url);

async function source(path) {
  return readFile(new URL(path, root), "utf8");
}

test("reviewer sign-in offers a non-enumerating password recovery flow", async () => {
  const [html, api, admin, config, authConfig] = await Promise.all([
    source("index.html"),
    source("js/api.js"),
    source("js/admin.js"),
    source("js/config.js"),
    source("supabase/config.toml")
  ]);

  assert.match(html, /id="forgot-password" type="button"/);
  assert.match(html, /id="password-recovery"/);
  assert.match(html, /id="reset-password" type="password"[^>]*minlength="12"/);
  assert.match(html, /id="reset-password-confirm" type="password"[^>]*minlength="12"/);
  assert.match(config, /PASSWORD_RESET_REDIRECT_URL: "https:\/\/flood-map-capstone\.pages\.dev"/);
  assert.match(config, /REVIEWER_PASSWORD_MIN_LENGTH = 12/);
  assert.match(authConfig, /minimum_password_length = 12/);
  assert.match(api, /resetPasswordForEmail\(email, \{ redirectTo: CFG\.PASSWORD_RESET_REDIRECT_URL \}\)/);
  assert.match(api, /detectSessionInUrl: isPasswordRecoveryUrl\(\)/);
  assert.match(api, /query\.delete\(name\)/);
  assert.match(api, /const fragment = new URLSearchParams\(location\.hash\.slice\(1\)\)/);
  assert.match(api, /fragment\.delete\(name\)/);
  assert.match(api, /const remainingFragment = fragment\.toString\(\)/);
  assert.match(api, /history\.replaceState\(null, "", location\.pathname \+ \(remaining \? "\?" \+ remaining : ""\) \+\n {4}\(remainingFragment \? "#" \+ remainingFragment : ""\)\)/);
  assert.match(api, /async updatePassword\(password\)[\s\S]*?password\.length < REVIEWER_PASSWORD_MIN_LENGTH[\s\S]*?sdk\.auth\.updateUser\(\{ password \}\)/);
  assert.match(api, /getAuthenticatorAssuranceLevel\(\)/);
  assert.match(api, /listFactors\(\)/);
  assert.match(api, /challengeAndVerify\(\{ factorId, code \}\)/);
  assert.match(api, /mfa_required/);
  assert.match(html, /id="mfa-dialog"/);
  assert.match(admin, /await requestMfa\(login\.factors\)/);
  assert.match(admin, /API\.verifyMfa\(\$\("#mfa-factor"\)\.value, code\)/);
  assert.match(admin, /if \(mfaPending\)[\s\S]*?await API\.logout\(\)\.catch/);
  assert.match(admin, /If this email is eligible for reviewer sign-in, reset instructions are on the way\./);
  assert.doesNotMatch(admin, /Password reset could not be started/);
  assert.match(admin, /if \(password\.length < REVIEWER_PASSWORD_MIN_LENGTH\)/);
  assert.match(admin, /Use at least " \+ REVIEWER_PASSWORD_MIN_LENGTH \+ " characters for your new password\./);
  assert.match(admin, /if \(password !== confirmation\)/);
  assert.match(admin, /event\.submitter \?\? \$\("#password-recovery button\[type=\\"submit\\"\]"\)/);
  assert.match(admin, /event\.submitter \?\? \$\("#lf button\[type=\\"submit\\"\]"\)/);
  assert.match(admin, /passwordRecovery = true;\s*notifyAdminSession\(\);/);
  assert.match(admin, /passwordRecovery = false;\s*focusSignIn = true;\s*notifyAdminSession\(\);/);
  assert.match(admin, /return authed \|\| passwordRecovery;/);
  assert.match(admin, /await leavePasswordRecovery\("Password updated\. Sign in with your new password\."\)/);
  assert.match(admin, /function focusReviewResult\(trigger\) \{[\s\S]*?if \(!adminIsVisible\(\)\) return;[\s\S]*?trigger instanceof HTMLElement && trigger\.isConnected[\s\S]*?const heading = \$\("#dt h3"\);[\s\S]*?heading\.focus\(\);/);
  assert.match(admin, /focusReviewResult\(request\.trigger\)/);
  assert.match(admin, /const view = adminViewVersion;[\s\S]*?finallyPromise\(review\(ids, "rejected", reason\), \(\) => \{\s*if \(view === adminViewVersion\) focusReviewResult\(trigger\);/);
  assert.match(admin, /const MAX_EXPORT_ROWS = 10_000/);
  assert.match(admin, /batch\.count > MAX_EXPORT_ROWS/);
  assert.match(admin, /publication_updated_at/);
  assert.match(admin, /publication_updated_by/);
});

test("admin route changes and session changes invalidate private UI work", async () => {
  const [admin, app, api] = await Promise.all([
    source("js/admin.js"),
    source("js/app.js"),
    source("js/api.js")
  ]);

  assert.match(admin, /export function leaveAdmin\(\) \{[\s\S]*?busy = false;\s*verificationRequest = null;[\s\S]*?bulkRequest = null;[\s\S]*?revokePhoto\(\);[\s\S]*?#bulk-confirm-dialog/);
  assert.match(admin, /let signOutInFlight = false;/);
  assert.match(admin, /async function signOutAdmin\(message = ""\) \{\s*if \(signOutInFlight\) return;\s*signOutInFlight = true;[\s\S]*?await showAdmin\(\);\s*try \{\s*await API\.logout\(\);[\s\S]*?finally \{\s*signOutInFlight = false;\s*\}[\s\S]*?await showAdmin\(\);/);
  assert.match(admin, /\$\("#lf"\)\.hidden = authed \|\| passwordRecovery \|\| signOutInFlight;/);
  assert.match(admin, /\$\("#lf"\)\.onsubmit = async event => \{\s*event\.preventDefault\(\);\s*if \(signOutInFlight\) return;/);
  assert.match(admin, /const session = sessionVersion;[\s\S]*?if \(!currentSession\(session\) \|\| view !== adminViewVersion \|\| !adminIsVisible\(\)\) return;/);
  assert.match(admin, /async function counts\(\) \{\s*const session = sessionVersion;\s*const view = adminViewVersion;[\s\S]*?if \(currentSession\(session\) && view === adminViewVersion && adminIsVisible\(\)/);
  assert.match(admin, /const view = adminViewVersion;[\s\S]*?if \(!currentSession\(session\) \|\| view !== adminViewVersion \|\| !adminIsVisible\(\)\) return;/);
  assert.match(admin, /async function review\([\s\S]*?const view = adminViewVersion;[\s\S]*?if \(session === sessionVersion && view === adminViewVersion\)/);
  assert.match(admin, /async function submitVerification\(\) \{[\s\S]*?const view = adminViewVersion;[\s\S]*?if \(session === sessionVersion && view === adminViewVersion\)/);
  assert.match(admin, /finallyPromise\(review\(request\.ids, request\.status\), \(\) => \{\s*if \(view === adminViewVersion\) focusReviewResult/);
  assert.match(admin, /export function leaveAdmin\(\) \{[\s\S]*?resetAdvisoryEditor\(\);\s*\}/);
  assert.match(admin, /if \(session === sessionVersion && view === adminViewVersion\) exportButton\.disabled = false;/);
  assert.match(admin, /loginSession = \+\+sessionVersion;[\s\S]*?currentSession\(loginSession\).*?disconnect = cleanup/);
  assert.match(admin, /clearTimeout\(notificationTimer\);[\s\S]*?rows = \[\];[\s\S]*?\$\("#tb"\)\.replaceChildren\(\);[\s\S]*?\$\("#dt"\)\.replaceChildren\(\);/);
  assert.match(app, /if \(current !== "admin"\) \{[\s\S]*?leaveAdmin\(\);[\s\S]*?previousRoute === "admin"[\s\S]*?expireAdminSession\("Your reviewer session ended\. Sign in again\."\)/);
  assert.match(app, /ppfm:auth-expired/);
  assert.match(api, /auth\.onAuthStateChange/);
  assert.match(api, /event === "SIGNED_OUT" \|\| event === "TOKEN_REFRESH_FAILED"/);
  assert.match(api, /if \(denied\) notifyAuthExpired\("protected-request-denied"\)/);
});
