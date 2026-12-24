const checkbox = document.getElementById("enabled");
const statusText = document.getElementById("status");
const warningText = document.getElementById("warning");
let savedEnabled = true;
let savedWarning = null;

const warnings = {
  posts: "X changed its Home page, so Un Twitter is hiding every post there as a backup. Check for an update.",
  layout: "Un Twitter can’t find X’s Home timeline. X may have changed its page. Check for an update.",
};

function renderSetting(enabled) {
  savedEnabled = enabled;
  checkbox.checked = enabled;
  checkbox.disabled = false;
  statusText.textContent = enabled
    ? "Home timeline posts and trending topics are hidden."
    : "X is shown as usual.";
  renderWarning(savedWarning);
}

function renderWarning(warning) {
  savedWarning = warning;
  // The warnings describe hiding, so they apply only while it is on.
  const message = savedEnabled ? warnings[warning?.problem] : undefined;
  warningText.hidden = !message;
  warningText.textContent = message ?? "";
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  if (changes.enabled) renderSetting(changes.enabled.newValue !== false);
  if (changes.layoutWarning) renderWarning(changes.layoutWarning.newValue);
});

checkbox.addEventListener("change", async () => {
  const enabled = checkbox.checked;
  checkbox.disabled = true;
  statusText.textContent = "Saving setting…";

  try {
    await chrome.storage.local.set({ enabled });
    const settings = await chrome.storage.local.get({ enabled: true });
    renderSetting(settings.enabled !== false);
  } catch {
    checkbox.checked = savedEnabled;
    checkbox.disabled = false;
    statusText.textContent = "Couldn’t update the setting. Try again.";
  }
});

chrome.storage.local.get({ enabled: true, layoutWarning: null }).then(
  (settings) => {
    renderSetting(settings.enabled !== false);
    renderWarning(settings.layoutWarning);
  },
  () => {
    statusText.textContent = "Couldn’t load the setting. Reopen this popup to try again.";
  },
);
