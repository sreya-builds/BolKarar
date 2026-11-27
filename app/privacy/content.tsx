import policy from "../../lib/privacy.json";
export default function PrivacyPolicy() {
  return (
    <main className="privacy">
      <a href="/">← Back to BolKarar</a>
      <h1>Privacy Policy</h1>
      <p className="muted">Updated {policy.updated} · Prototype</p>
      <p>{policy.intro}</p>
      {policy.sections.map((section) => (
        <section key={section.title}>
          <h2>{section.title}</h2>
          <p>{section.text}</p>
        </section>
      ))}
      <a
        href="https://policies.google.com/privacy"
        target="_blank"
        rel="noreferrer"
      >
        Google Privacy Policy
      </a>
    </main>
  );
}
