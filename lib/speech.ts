type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult:
    | ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void)
    | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type SpeechWindow = Window & {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
};
export function listen(
  language: string,
  onText: (text: string) => void,
  onEnd: () => void,
  onError: (message: string) => void,
) {
  const w = window as SpeechWindow;
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  if (!Ctor)
    throw new Error(
      "Speech recognition is unavailable in this browser. You can type the same words below.",
    );
  const r = new Ctor();
  r.lang = language;
  r.continuous = false;
  r.interimResults = false;
  r.onresult = (e) =>
    onText(
      Array.from(e.results)
        .map((item) => item[0].transcript)
        .join(" "),
    );
  r.onerror = (e) =>
    onError(
      e.error === "not-allowed"
        ? "Microphone access was denied. Allow it in browser settings or type below."
        : `Speech recognition: ${e.error}. Please try again or type below.`,
    );
  r.onend = onEnd;
  r.start();
  return r;
}
export function speak(
  text: string,
  language: string,
  onError: (message: string) => void,
) {
  if (!("speechSynthesis" in window))
    return onError("Read-aloud is unavailable in this browser.");
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = language;
  utterance.rate = 0.88;
  const voices = speechSynthesis.getVoices();
  const voice = voices.find((v) => v.lang.startsWith(language.split("-")[0]));
  if (voice) utterance.voice = voice;
  else if (language.startsWith("hi"))
    onError(
      "No Hindi voice is installed. Install a Hindi system voice for reliable read-aloud.",
    );
  utterance.onerror = () =>
    onError(
      "Read-aloud could not complete. Check the installed system voices.",
    );
  speechSynthesis.speak(utterance);
}
