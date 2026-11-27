// Optional live cloud smoke test. Uses synthetic text and the private local debug token.
import { initializeApp } from "firebase/app";
import { initializeAppCheck, CustomProvider } from "firebase/app-check";
import { getAI, getGenerativeModel, GoogleAIBackend } from "firebase/ai";
process.loadEnvFile(".env.local");
const env = process.env;
const app = initializeApp({
  apiKey: env.NEXT_PUBLIC_FIREBASE_API_KEY,
  projectId: env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: env.NEXT_PUBLIC_FIREBASE_APP_ID,
});
const debugToken = env.NEXT_PUBLIC_FIREBASE_APPCHECK_DEBUG_TOKEN;
if (!debugToken)
  throw Error("A registered private local App Check debug token is required.");
initializeAppCheck(app, {
  provider: new CustomProvider({
    getToken: async () => {
      const r = await fetch(
        `https://firebaseappcheck.googleapis.com/v1/projects/${app.options.projectId}/apps/${app.options.appId}:exchangeDebugToken?key=${app.options.apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ debug_token: debugToken, limited_use: true }),
        },
      );
      const body = await r.json();
      if (!r.ok)
        throw Error(
          `App Check exchange failed (${r.status}): ${body.error?.message || "unknown error"}`,
        );
      return {
        token: body.token,
        expireTimeMillis: Date.now() + Number.parseInt(body.ttl) * 1000,
      };
    },
  }),
});
const model = getGenerativeModel(
  getAI(app, {
    backend: new GoogleAIBackend(),
    useLimitedUseAppCheckTokens: true,
  }),
  { model: "gemini-3.5-flash-lite" },
);
try {
  const r = await model.generateContent(
    "For a synthetic test: a worker paints a room for 900 INR per day. Return only the daily rate as a number.",
  );
  if (!r.response.text().includes("900"))
    throw Error("Unexpected synthetic response");
  console.log(
    "PASS: Firebase AI Logic cloud request returned the synthetic daily rate with an App Check token. This does not verify browser or on-device inference.",
  );
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
