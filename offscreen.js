let audio = null;

function getAudio() {
  if (!audio) {
    audio = new Audio(chrome.runtime.getURL("done.mp3"));
    audio.preload = "auto";
    audio.volume = 0.9;
  }

  return audio;
}

async function playMp3Sound() {
  const sound = getAudio();

  sound.pause();
  sound.currentTime = 0;
  sound.volume = 0.9;

  await sound.play();
}

function playFallbackBeep() {
  const AudioContextClass = self.AudioContext || self.webkitAudioContext;
  const context = new AudioContextClass();

  const oscillator = context.createOscillator();
  const gain = context.createGain();

  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(880, context.currentTime);
  oscillator.frequency.exponentialRampToValueAtTime(
    660,
    context.currentTime + 0.18
  );

  gain.gain.setValueAtTime(0.001, context.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.2, context.currentTime + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.35);

  oscillator.connect(gain);
  gain.connect(context.destination);

  oscillator.start();
  oscillator.stop(context.currentTime + 0.4);
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || message.target !== "offscreen") {
    return false;
  }

  if (message.type !== "GPTBELL_PLAY_SOUND") {
    return false;
  }

  playMp3Sound()
    .then(() => {
      sendResponse({ ok: true });
    })
    .catch(() => {
      try {
        playFallbackBeep();
        sendResponse({ ok: true, fallback: true });
      } catch (error) {
        sendResponse({
          ok: false,
          error: error?.message || String(error)
        });
      }
    });

  return true;
});