const checkbox = document.getElementById("enabled");
const statusText = document.getElementById("status");
let savedEnabled = true;

function renderSetting(enabled) {
  savedEnabled = enabled;
  checkbox.checked = enabled;
  checkbox.disabled = false;
  statusText.textContent = enabled
    ? "Other accounts’ posts are hidden on Home."
    : "Your Home timeline is shown as usual.";
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.enabled) {
    renderSetting(changes.enabled.newValue !== false);
  }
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

chrome.storage.local.get({ enabled: true }).then(
  (settings) => renderSetting(settings.enabled !== false),
  () => {
    statusText.textContent = "Couldn’t load the setting. Reopen this popup to try again.";
  },
);
