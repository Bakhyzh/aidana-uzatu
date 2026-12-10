const settings = window.invitationSettings;
const byId = (id) => document.getElementById(id);
const months = [
  "қаңтар", "ақпан", "наурыз", "сәуір", "мамыр", "маусым",
  "шілде", "тамыз", "қыркүйек", "қазан", "қараша", "желтоқсан"
];

document.title = `${settings.name} · Қыз ұзату`;
byId("name").textContent = settings.coverName;
byId("greeting-name").textContent = settings.invitationName;
byId("hosts").textContent = settings.hosts;
byId("restaurant").textContent = settings.restaurant;
byId("city").textContent = settings.city;
byId("address").textContent = settings.address;

const query = [settings.restaurant, settings.city, settings.address].join(", ");
byId("map-link").href = settings.mapUrl ||
  `https://2gis.kz/${settings.city === "Алматы" ? "almaty/" : ""}search/${encodeURIComponent(query)}`;

function showMedia(id, source) {
  if (!source) return;
  const element = byId(id);
  element.addEventListener("error", () => { element.hidden = true; }, { once: true });
  element.src = source;
  element.hidden = false;
}

showMedia("map", settings.mapEmbedUrl);
showMedia("cover-flowers", settings.media.cover);
showMedia("attire", settings.media.attire);

for (const ornament of ["lace", "corner"]) {
  const path = settings.media[ornament];
  document.documentElement.style.setProperty(
    `--${ornament}-image`,
    path ? `url(${JSON.stringify(path)})` : "none"
  );
}

// For current dates Almaty uses UTC+05:00. No dependence on the guest's time zone.
const dateTime = `${settings.date}T${settings.time}:00+05:00`;
const eventTime = Date.parse(dateTime);
const [year, month, day] = settings.date.split("-").map(Number);
const dateLabel = `${day} ${months[month - 1]} ${year}`;
const numericDate = settings.date.split("-").reverse().join(".");
byId("cover-date").dateTime = dateTime;
byId("cover-day").textContent = numericDate;
byId("cover-hour").textContent = settings.time;
byId("event-date").dateTime = dateTime;
byId("event-date").textContent = `${numericDate} | ${settings.time}`;

function renderCalendar() {
  byId("calendar-month").textContent = `${months[month - 1]} ${year}`;
  const offset = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7;
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const weeks = Math.ceil((lastDay + offset) / 7);
  const body = byId("calendar-days");

  for (let week = 0; week < weeks; week++) {
    const row = body.insertRow();
    for (let weekday = 0; weekday < 7; weekday++) {
      const cell = row.insertCell();
      const date = week * 7 + weekday - offset + 1;
      if (date < 1 || date > lastDay) continue;

      if (date === day) {
        const marker = document.createElement("span");
        marker.className = "celebration";
        marker.textContent = date;
        marker.setAttribute("aria-label", `${dateLabel}, той күні`);
        cell.append(marker);
      } else {
        cell.textContent = date;
      }
    }
  }
}

renderCalendar();

const countUnits = [
  ["days", 86400],
  ["hours", 3600],
  ["minutes", 60],
  ["seconds", 1]
].map(([id, duration]) => [byId(id), duration]);

function updateClock() {
  const remaining = eventTime - Date.now();
  if (remaining <= 0) {
    byId("countdown-title").textContent = "Той күні келді!";
    byId("countdown-values").hidden = true;
    return false;
  }

  let seconds = Math.ceil(remaining / 1000);
  for (const [element, duration] of countUnits) {
    element.textContent = String(Math.floor(seconds / duration)).padStart(2, "0");
    seconds %= duration;
  }
  return true;
}

if (updateClock()) {
  const timer = setInterval(() => {
    if (!updateClock()) clearInterval(timer);
  }, 1000);
}

byId("music").hidden = !settings.media.audio;

if (settings.media.audio) {
  const audio = byId("audio");
  const musicButton = byId("music-button");
  const musicStatus = byId("music-status");
  audio.src = settings.media.audio;

  function setMusicPlaying(playing) {
    musicButton.setAttribute("aria-pressed", String(playing));
    musicButton.setAttribute("aria-label", playing ? "Әуенді кідірту" : "Әуенді қосу");
    byId("music-icon").textContent = playing ? "Ⅱ" : "▶";
  }

  function showMusicError() {
    setMusicPlaying(false);
    musicStatus.textContent = "Әуенді қосу мүмкін болмады. Қайта басып көріңіз.";
  }

  function playMusic() {
    audio.play().catch((error) => {
      if (error.name !== "AbortError") showMusicError();
    });
  }

  audio.addEventListener("playing", () => {
    musicStatus.textContent = "";
    setMusicPlaying(true);
  });
  audio.addEventListener("pause", () => setMusicPlaying(false));
  audio.addEventListener("error", showMusicError);

  musicButton.addEventListener("click", () => {
    if (audio.paused) {
      if (audio.error) audio.load();
      playMusic();
    } else {
      audio.pause();
    }
  });

  audio.play().catch((error) => {
    if (error.name === "NotAllowedError") {
      document.addEventListener("click", (event) => {
        if (audio.paused && !musicButton.contains(event.target)) playMusic();
      }, { once: true });
    }
  });
}

const form = byId("rsvp-form");
const nameField = byId("guest-name");
const choices = form.elements.attendance;
const submitButton = byId("submit-response");
const fields = byId("rsvp-fields");
const status = byId("form-status");
const counter = byId("guest-counter");
const minus = byId("guest-minus");
const plus = byId("guest-plus");
const maxCompanions = 2147483647; // PostgreSQL integer range.
let companions = 0;
let minimum = 0;
let submitting = false;
let submitted = false;

function setCompanions(value) {
  companions = value;
  byId("guest-count").value = String(value);
  minus.disabled = value <= minimum;
  plus.disabled = value >= maxCompanions;
}

for (const choice of choices) {
  choice.addEventListener("change", () => {
    minimum = choices.value === "with_spouse" ? 1 : 0;
    counter.hidden = choices.value === "no";
    setCompanions(minimum);
  });
}

minus.addEventListener("click", () => setCompanions(Math.max(minimum, companions - 1)));
plus.addEventListener("click", () => setCompanions(Math.min(maxCompanions, companions + 1)));

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (submitting || submitted) return;
  status.textContent = "";

  const name = nameField.value.trim();
  if (!name || name.length > 100) {
    status.textContent = "Есіміңізді енгізіңіз (100 таңбаға дейін).";
    nameField.focus();
    return;
  }

  if (!choices.value) {
    status.textContent = "Жауап нұсқасын таңдаңыз.";
    choices[0].focus();
    return;
  }

  const { url, publishableKey } = settings.supabase;
  if (!url || !publishableKey.startsWith("sb_publishable_")) {
    status.textContent = "Сауалнама әзірге қосылмаған. Кейінірек қайталап көріңіз.";
    return;
  }

  const response = { guest_name: name, attendance: choices.value, companions };
  submitting = true;
  submitButton.disabled = true;
  fields.disabled = true;
  submitButton.textContent = "Жіберіліп жатыр…";
  form.setAttribute("aria-busy", "true");

  try {
    const result = await fetch(new URL("/rest/v1/uzatu_responses", url), {
      method: "POST",
      headers: {
        apikey: publishableKey,
        "Content-Type": "application/json",
        Prefer: "return=minimal"
      },
      body: JSON.stringify(response),
      redirect: "error"
    });
    if (!result.ok) throw new Error(`HTTP ${result.status}`);

    submitted = true;
    status.textContent = "Жауабыңызға рақмет!";
  } catch {
    status.textContent = "Жауабыңыз сақталмады. Қайта жіберіп көріңіз.";
  } finally {
    submitting = false;
    submitButton.disabled = submitted;
    fields.disabled = submitted;
    submitButton.textContent = "Жіберу";
    form.removeAttribute("aria-busy");
  }
});
