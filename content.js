(() => {
  let lastArmAt = 0;

  function armBackground() {
    const now = Date.now();

    if (now - lastArmAt < 1500) {
      return;
    }

    lastArmAt = now;

    chrome.runtime.sendMessage(
      {
        target: "background",
        type: "GPTBELL_ARM"
      },
      () => {
        void chrome.runtime.lastError;
      }
    );
  }

  function isPromptArea(target) {
    if (!target || !(target instanceof Element)) {
      return false;
    }

    return Boolean(
      target.closest("textarea") ||
      target.closest('[contenteditable="true"]') ||
      target.closest("#prompt-textarea") ||
      target.closest('[data-testid="composer"]')
    );
  }

  function isSendButton(target) {
    if (!target || !(target instanceof Element)) {
      return false;
    }

    return Boolean(
      target.closest('button[data-testid="send-button"]') ||
      target.closest('button[aria-label*="Send"]') ||
      target.closest('button[aria-label*="Senden"]')
    );
  }

  document.addEventListener(
    "keydown",
    (event) => {
      if (isPromptArea(event.target)) {
        armBackground();
      }
    },
    true
  );

  document.addEventListener(
    "input",
    (event) => {
      if (isPromptArea(event.target)) {
        armBackground();
      }
    },
    true
  );

  document.addEventListener(
    "pointerdown",
    (event) => {
      if (isSendButton(event.target) || isPromptArea(event.target)) {
        armBackground();
      }
    },
    true
  );
})();