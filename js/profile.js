(function () {
  "use strict";

  const selector = document.getElementById("profileSelector");
  const form = document.getElementById("profileForm");
  const nameInput = document.getElementById("playerNameInput");
  const avatarInput = document.getElementById("avatarInput");
  const colorInput = document.getElementById("colorInput");
  const newButton = document.getElementById("newProfile");
  const switchButton = document.getElementById("switchProfile");
  const submitButton = document.getElementById("saveProfile");
  const message = document.getElementById("profileMessage");
  const previewAvatar = document.getElementById("previewAvatar");
  const previewName = document.getElementById("previewName");
  let editingId = null;
  let profiles = [];

  function showMessage(text, isError) {
    message.textContent = text;
    message.classList.toggle("error", Boolean(isError));
  }

  function updatePreview() {
    previewAvatar.textContent = avatarInput.value;
    previewAvatar.style.setProperty("--profile-color", colorInput.value);
    previewName.textContent = nameInput.value.trim() || "Your player name";
  }

  function fillProfile(profile) {
    editingId = profile.id;
    nameInput.value = profile.name;
    avatarInput.value = profile.avatar;
    colorInput.value = profile.color;
    submitButton.textContent = "Save profile";
    switchButton.disabled = profile.id === ArcadeCore.getProfile().id;
    updatePreview();
  }

  function populateProfiles(selectedId) {
    profiles = ArcadeCore.getProfiles();
    if (!profiles.length) {
      const guest = ArcadeCore.saveProfile({ id: "guest", name: "Guest Player", avatar: "⚡", color: "#56e5f2" });
      if (!guest) {
        showMessage("Browser storage is unavailable; profile changes cannot be saved.", true);
        return;
      }
      profiles = ArcadeCore.getProfiles();
    }
    selector.replaceChildren();
    profiles.forEach(profile => {
      const option = document.createElement("option");
      option.value = profile.id;
      option.textContent = profile.avatar + "  " + profile.name;
      selector.appendChild(option);
    });
    const active = ArcadeCore.getProfile();
    selector.value = selectedId || active.id;
    const profile = profiles.find(item => item.id === selector.value) || active;
    fillProfile(profile);
  }

  selector.addEventListener("change", () => {
    const profile = profiles.find(item => item.id === selector.value);
    if (profile) fillProfile(profile);
  });

  nameInput.addEventListener("input", updatePreview);
  avatarInput.addEventListener("change", updatePreview);
  colorInput.addEventListener("input", updatePreview);

  newButton.addEventListener("click", () => {
    editingId = null;
    selector.value = "";
    nameInput.value = "";
    avatarInput.value = "⚡";
    colorInput.value = "#56e5f2";
    submitButton.textContent = "Create player";
    switchButton.disabled = true;
    showMessage("Create a new local profile, or choose one above to edit.");
    updatePreview();
    nameInput.focus();
  });

  switchButton.addEventListener("click", () => {
    try {
      ArcadeCore.activateProfile(selector.value);
      showMessage("Active player switched. Returning to the arcade...");
      setTimeout(() => { location.href = "index.html"; }, 400);
    } catch (error) {
      showMessage(error.message, true);
    }
  });

  form.addEventListener("submit", event => {
    event.preventDefault();
    try {
      const saved = ArcadeCore.saveProfile({
        id: editingId,
        name: nameInput.value,
        avatar: avatarInput.value,
        color: colorInput.value
      });
      if (!saved) {
        showMessage("Browser storage is unavailable; profile changes could not be saved.", true);
        return;
      }
      showMessage("Profile saved. Returning to the arcade...");
      setTimeout(() => { location.href = "index.html"; }, 400);
    } catch (error) {
      showMessage(error.message, true);
    }
  });

  populateProfiles();
})();
