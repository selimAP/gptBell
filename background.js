const OFFSCREEN_DOCUMENT_PATH = "offscreen.html";

const ARM_TTL_MS = 10 * 60 * 1000;

let creatingOffscreenDocument = null;

function armKey(tabId) {
  return `gptbell_arm_${tabId}`;
}

function requestKey(requestId) {
  return `gptbell_request_${requestId}`;
}

async function storageGet(key) {
  const result = await chrome.storage.session.get(key);
  return result[key];
}

async function storageSet(key, value) {
  await chrome.storage.session.set({
    [key]: value
  });
}

async function storageRemove(key) {
  await chrome.storage.session.remove(key);
}

async function armTab(tabId) {
  if (typeof tabId !== "number" || tabId < 0) {
    return;
  }

  await storageSet(armKey(tabId), {
    tabId,
    armedAt: Date.now(),
    expiresAt: Date.now() + ARM_TTL_MS
  });

  console.log("[GPTBell] Armed tab:", tabId);
}

async function getValidArm(tabId) {
  const arm = await storageGet(armKey(tabId));

  if (!arm) {
    return null;
  }

  if (Date.now() > arm.expiresAt) {
    await storageRemove(armKey(tabId));
    return null;
  }

  return arm;
}

async function clearArm(tabId) {
  await storageRemove(armKey(tabId));
}

function isChatGPTResponseRequest(url) {
  try {
    const parsedUrl = new URL(url);
    const hostname = parsedUrl.hostname;
    const path = parsedUrl.pathname.toLowerCase();

    const isChatGPTHost =
      hostname === "chatgpt.com" ||
      hostname === "chat.openai.com";

    if (!isChatGPTHost) {
      return false;
    }

    return (
      path.includes("/backend-api/conversation") ||
      path.includes("/backend-api/f/conversation") ||
      path.includes("/backend-anon/conversation") ||
      path.includes("/backend-api/responses") ||
      path.includes("/backend-api/f/responses")
    );
  } catch (_) {
    return false;
  }
}

async function hasOffscreenDocument() {
  const offscreenUrl = chrome.runtime.getURL(OFFSCREEN_DOCUMENT_PATH);

  if ("getContexts" in chrome.runtime) {
    const contexts = await chrome.runtime.getContexts({
      contextTypes: ["OFFSCREEN_DOCUMENT"],
      documentUrls: [offscreenUrl]
    });

    return contexts.length > 0;
  }

  const clientsList = await clients.matchAll();
  return clientsList.some((client) => client.url === offscreenUrl);
}

async function ensureOffscreenDocument() {
  if (await hasOffscreenDocument()) {
    return;
  }

  if (creatingOffscreenDocument) {
    await creatingOffscreenDocument;
    return;
  }

  creatingOffscreenDocument = chrome.offscreen.createDocument({
    url: OFFSCREEN_DOCUMENT_PATH,
    reasons: ["AUDIO_PLAYBACK"],
    justification: "Play a sound when ChatGPT finishes responding."
  });

  await creatingOffscreenDocument;
  creatingOffscreenDocument = null;
}

async function playSound() {
  await ensureOffscreenDocument();

  await chrome.runtime.sendMessage({
    target: "offscreen",
    type: "GPTBELL_PLAY_SOUND"
  });
}

function showNotification(message) {
  chrome.notifications.create({
    type: "basic",
    iconUrl: "icon.png",
    title: "GPTBell",
    message
  });
}

async function notifyDone(tabId) {
  await clearArm(tabId);

  try {
    await playSound();
  } catch (error) {
    console.warn("[GPTBell] Sound failed:", error);
  }

  showNotification("ChatGPT ist fertig.");
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || message.target !== "background") {
    return false;
  }

  if (message.type === "GPTBELL_ARM") {
    const tabId = sender.tab && sender.tab.id;

    armTab(tabId)
      .then(() => {
        sendResponse({ ok: true });
      })
      .catch((error) => {
        sendResponse({
          ok: false,
          error: error?.message || String(error)
        });
      });

    return true;
  }

  sendResponse({ ok: false });
  return false;
});

chrome.webRequest.onBeforeRequest.addListener(
  async (details) => {
    if (details.method !== "POST") {
      return;
    }

    if (details.tabId < 0) {
      return;
    }

    if (!isChatGPTResponseRequest(details.url)) {
      return;
    }

    const arm = await getValidArm(details.tabId);

    if (!arm) {
      return;
    }

    await storageSet(requestKey(details.requestId), {
      requestId: details.requestId,
      tabId: details.tabId,
      url: details.url,
      startedAt: Date.now()
    });

    console.log("[GPTBell] Watching request:", details.url);
  },
  {
    urls: [
      "https://chatgpt.com/*",
      "https://chat.openai.com/*"
    ]
  }
);

chrome.webRequest.onCompleted.addListener(
  async (details) => {
    const trackedRequest = await storageGet(requestKey(details.requestId));

    if (!trackedRequest) {
      return;
    }

    await storageRemove(requestKey(details.requestId));

    console.log("[GPTBell] Request completed:", trackedRequest.url);

    await notifyDone(trackedRequest.tabId);
  },
  {
    urls: [
      "https://chatgpt.com/*",
      "https://chat.openai.com/*"
    ]
  }
);

chrome.webRequest.onErrorOccurred.addListener(
  async (details) => {
    const trackedRequest = await storageGet(requestKey(details.requestId));

    if (!trackedRequest) {
      return;
    }

    await storageRemove(requestKey(details.requestId));

    console.log("[GPTBell] Request ended with error:", details.error);
  },
  {
    urls: [
      "https://chatgpt.com/*",
      "https://chat.openai.com/*"
    ]
  }
);

chrome.action.onClicked.addListener(() => {
  playSound()
    .then(() => {
      showNotification("Test-Ton abgespielt.");
    })
    .catch((error) => {
      showNotification("Test fehlgeschlagen: " + (error?.message || String(error)));
    });
});