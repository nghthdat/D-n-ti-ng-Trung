export function canSpeakChinese(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export function speakChinese(text: string, rate = 0.88): boolean {
  if (!canSpeakChinese()) return false;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "zh-CN";
    utter.rate = rate;

    const voices = window.speechSynthesis.getVoices();
    const zhVoice = voices.find(
      (v) => v.lang.toLowerCase() === "zh-cn" || v.lang.toLowerCase().startsWith("zh")
    );
    if (zhVoice) {
      utter.voice = zhVoice;
    }

    window.speechSynthesis.speak(utter);
    return true;
  } catch {
    return false;
  }
}

export function speakChineseSlow(text: string): boolean {
  return speakChinese(text, 0.56);
}

export function stopSpeech(): void {
  if (!canSpeakChinese()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}
