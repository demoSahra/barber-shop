"use strict";

const barbers = [
  { id: "maks", name: "Макс", specialty: "Скин-фейд и короткие формы", experience: "6 лет за креслом", artist: "The Prodigy", track: "Breathe" },
  { id: "kirill", name: "Кирилл", specialty: "Форма бороды и горячее бритьё", experience: "9 лет за креслом", artist: "Wu-Tang Clan", track: "Gravel Pit" },
  { id: "lena", name: "Лена", specialty: "Длинные формы и текстура", experience: "5 лет за креслом", artist: "Massive Attack", track: "Angel" }
];

const serviceGroups = [
  {
    label: "Длина волос", name: "hair", initial: "fade",
    options: [
      { id: "fade", label: "Короткие / фейд", title: "Короткая стрижка / фейд", cost: 1800, minutes: 45, barber: "maks", weight: 3 },
      { id: "medium", label: "Средняя", title: "Стрижка средней длины", cost: 2200, minutes: 60, barber: "lena", weight: 4 },
      { id: "long", label: "Длинные", title: "Стрижка длинных волос", cost: 2600, minutes: 75, barber: "lena", weight: 5 },
      { id: "hair-none", label: "Без стрижки", cost: 0, minutes: 0 }
    ]
  },
  {
    label: "Борода", name: "beard", initial: "beard-none",
    options: [
      { id: "beard-none", label: "Без бороды", cost: 0, minutes: 0 },
      { id: "trim", label: "Моделирование", title: "Моделирование бороды", cost: 1000, minutes: 30, barber: "kirill", weight: 3 },
      { id: "shave", label: "Горячее бритьё", title: "Горячее бритьё", cost: 1400, minutes: 35, barber: "kirill", weight: 5 }
    ]
  },
  {
    label: "Уход", name: "care", initial: "care-none",
    options: [
      { id: "care-none", label: "Без ухода", cost: 0, minutes: 0 },
      { id: "towel", label: "Горячее полотенце", title: "Горячее полотенце", cost: 500, minutes: 15, barber: "kirill", weight: 1 },
      { id: "styling", label: "Укладка", title: "Укладка с текстурой", cost: 650, minutes: 15, barber: "lena", weight: 1 }
    ]
  }
];

const opening = 11 * 60;
const closing = 22 * 60;
const slotStep = 30;
const timeZone = "Europe/Moscow";
const storageKey = "blade-noise-bookings-v1";
const clock = new Intl.DateTimeFormat("en-GB", {
  timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23"
});
const shortDate = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short", timeZone: "UTC" });
const fullDate = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", timeZone: "UTC" });
const rubles = new Intl.NumberFormat("ru-RU", { style: "currency", currency: "RUB", maximumFractionDigits: 0 });
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const svgIcon = (id) => `<svg aria-hidden="true"><use href="#icon-${id}"/></svg>`;
const money = (value) => rubles.format(value);
const portrait = (id) => `assets/${id}.webp`;

function makeChoice({ name, value, label, checked = false, disabled = false, accessibleLabel }) {
  const wrapper = document.createElement("label");
  wrapper.className = "choice";
  const input = document.createElement("input");
  Object.assign(input, { type: "radio", name, value, checked, disabled });
  if (accessibleLabel) input.setAttribute("aria-label", accessibleLabel);
  const caption = document.createElement("span");
  caption.append(label);
  wrapper.append(input, caption);
  return wrapper;
}

const builderForm = $("#builder-controls");
const summaryButton = $("[data-book='combo']");

serviceGroups.forEach((group, index) => {
  const row = document.createElement("fieldset");
  row.className = "service-row";
  const title = document.createElement("div");
  title.className = "service-title";
  title.id = `service-label-${group.name}`;
  row.setAttribute("aria-labelledby", title.id);
  const number = document.createElement("span");
  number.className = "service-number";
  number.setAttribute("aria-hidden", "true");
  number.textContent = `0${index + 1} /`;
  title.append(number, group.label);
  const options = document.createElement("div");
  options.className = "option-list";
  group.options.forEach((option) => options.append(makeChoice({
    name: group.name, value: option.id, label: option.label, checked: option.id === group.initial
  })));
  row.append(title, options);
  builderForm.append(row);
});

function calculateCombo(useDefaults = false) {
  const services = serviceGroups.map((group) => {
    const id = useDefaults ? group.initial : builderForm.elements[group.name].value;
    return group.options.find((option) => option.id === id);
  }).filter((option) => option?.minutes);
  const scores = new Map(barbers.map(({ id }) => [id, 0]));
  let cost = 0;
  let minutes = 0;
  services.forEach((service) => {
    cost += service.cost;
    minutes += service.minutes;
    scores.set(service.barber, scores.get(service.barber) + service.weight);
  });
  const barber = barbers.reduce((best, candidate) =>
    scores.get(candidate.id) > scores.get(best.id) ? candidate : best);
  return { services, cost, minutes, barber };
}

function updateCombo() {
  const combo = calculateCombo();
  const lines = combo.services.map((service) => {
    const line = document.createElement("li");
    const amount = document.createElement("span");
    amount.textContent = money(service.cost);
    line.append(service.title, amount);
    return line;
  });
  if (!lines.length) {
    const line = document.createElement("li");
    line.textContent = "Выбери хотя бы одну услугу";
    lines.push(line);
  }
  $("#summary-list").replaceChildren(...lines);
  $("#summary-price").textContent = money(combo.cost);
  $("#summary-time").textContent = `${combo.minutes} мин`;
  $(".recommendation").hidden = !combo.services.length;
  $("#summary-barber").textContent = combo.barber.name;
  $("#summary-portrait").src = portrait(combo.barber.id);
  summaryButton.disabled = !combo.services.length;
}

builderForm.addEventListener("change", updateCombo);
builderForm.addEventListener("submit", (event) => event.preventDefault());
updateCombo();

const crewGrid = $("#crew-grid");
crewGrid.innerHTML = barbers.map((barber) => `
  <article class="crew-card">
    <div class="crew-photo">
      <img src="${portrait(barber.id)}" alt="Портрет мастера: ${barber.name}" width="512" height="1024" loading="lazy" decoding="async">
      <span class="experience">${barber.experience}</span>
    </div>
    <div class="crew-info">
      <h3>${barber.name}</h3>
      <p class="specialty">${barber.specialty}</p>
      <button class="track-button" type="button" aria-pressed="false" aria-label="Эквалайзер: ${barber.artist}, ${barber.track}">
        <span class="equalizer" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
        <span><small>Трек на повторе</small><strong>${barber.artist} · ${barber.track}</strong></span>
      </button>
      <button class="button button-outline card-book" type="button" data-book="${barber.id}"><span>Выбрать мастера</span>${svgIcon("plus")}</button>
    </div>
  </article>
`).join("");

crewGrid.addEventListener("click", (event) => {
  const button = event.target.closest(".track-button");
  if (!button) return;
  const play = button.getAttribute("aria-pressed") !== "true";
  $$(".track-button[aria-pressed='true']", crewGrid).forEach((active) => active.setAttribute("aria-pressed", "false"));
  button.setAttribute("aria-pressed", String(play));
});

const dialog = $("#booking");
const bookingForm = $("#booking-form");
const barberSelect = $("#booking-barber");
const dayGrid = $("#booking-days");
const slotGrid = $("#booking-slots");
const slotHint = $(".slot-legend");
const slotEmpty = $("#slot-empty");
const bookingError = $("#booking-error");
const ticket = $("#ticket");
const confirmButton = $(".confirm-button");
let bookingCombo;
let opener;
let daySignature = "";
let slotSignature = "";
let memoryBookings = [];
let memoryOnly = false;

barberSelect.replaceChildren(...barbers.map(({ id, name }) => new Option(name, id)));

function businessTime(now = new Date()) {
  const parts = Object.fromEntries(clock.formatToParts(now).map(({ type, value }) => [type, value]));
  return { day: `${parts.year}-${parts.month}-${parts.day}`, minute: Number(parts.hour) * 60 + Number(parts.minute) };
}

function offsetDay(day, offset = 0) {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date;
}

function clockLabel(minute) {
  const hours = String(Math.floor(minute / 60)).padStart(2, "0");
  return `${hours}:${String(minute % 60).padStart(2, "0")}`;
}

function useMemoryStorage() {
  memoryOnly = true;
  $(".demo-note").textContent = "Хранилище браузера недоступно. Демо-брони сохраняются до закрытия страницы. Время московское.";
}

function readBookings() {
  if (memoryOnly) return memoryBookings;
  let raw;
  try {
    raw = localStorage.getItem(storageKey);
  } catch {
    useMemoryStorage();
    return memoryBookings;
  }
  try {
    const records = JSON.parse(raw);
    memoryBookings = Array.isArray(records) ? records.filter((record) =>
      record && typeof record.day === "string" && barbers.some((barber) => barber.id === record.barber)
      && Number.isInteger(record.start) && Number.isInteger(record.end)
      && record.start >= opening && record.end <= closing && record.end > record.start
    ) : [];
  } catch {
    memoryBookings = [];
  }
  return memoryBookings;
}

function saveBookings(records) {
  memoryBookings = records;
  if (memoryOnly) return;
  try {
    localStorage.setItem(storageKey, JSON.stringify(records));
  } catch {
    useMemoryStorage();
  }
}

function occupiedIntervals(day, barberId, records) {
  // Stable demo appointments leave room for both quick services and longer combos.
  const dayIndex = Math.floor(offsetDay(day).getTime() / 86400000);
  const barberIndex = barbers.findIndex(({ id }) => id === barberId);
  const offset = (dayIndex + barberIndex) % 3 * slotStep;
  const demo = [
    { start: 690 + offset, end: 735 + offset },
    { start: 870 - offset, end: 915 - offset },
    { start: 1080 + offset, end: 1130 + offset }
  ];
  return demo.concat(records.filter((record) => record.day === day && record.barber === barberId));
}

function slotsFor(day, barberId, duration, now = businessTime(), records = readBookings()) {
  const occupied = occupiedIntervals(day, barberId, records);
  const slots = [];
  for (let start = opening; start + duration <= closing; start += slotStep) {
    if (day < now.day || (day === now.day && start <= now.minute)) continue;
    const available = !occupied.some(({ start: from, end }) => start < end && start + duration > from);
    slots.push({ start, available });
  }
  return slots;
}

function updateChairStatus() {
  const { day, minute } = businessTime();
  const count = barbers.length;
  let label = "Демо · Закрыто до 11:00";
  if (minute >= opening && minute < closing) {
    const records = readBookings();
    const busy = barbers.filter(({ id }) => occupiedIntervals(day, id, records)
      .some(({ start, end }) => start <= minute && minute < end)).length;
    label = `Демо · Свободно кресел: ${count - busy}/${count}`;
  }
  [$("#chair-status"), ...$$("[data-chair-status]")].forEach((element) => {
    if (element.textContent !== label) element.textContent = label;
  });
}

function updateDays(preferredDay) {
  const now = businessTime();
  const today = now.day;
  const tomorrow = offsetDay(today, 1).toISOString().slice(0, 10);
  const current = preferredDay || bookingForm.elements.day?.value;
  const todayHasSlots = slotsFor(today, barberSelect.value, bookingCombo.minutes, now).some(({ available }) => available);
  const selected = [today, tomorrow].includes(current) ? current : todayHasSlots ? today : tomorrow;
  const signature = `${today}/${selected}`;
  if (signature === daySignature) return;
  daySignature = signature;
  const focused = dayGrid.contains(document.activeElement);
  dayGrid.replaceChildren(...[[today, "Сегодня"], [tomorrow, "Завтра"]].map(([day, label]) => {
    const caption = document.createDocumentFragment();
    const date = document.createElement("small");
    date.textContent = shortDate.format(offsetDay(day));
    caption.append(label, date);
    return makeChoice({ name: "day", value: day, label: caption, checked: selected === day });
  }));
  if (focused) $("input:checked", dayGrid)?.focus();
}

function updateSlots() {
  const day = bookingForm.elements.day.value;
  const barber = barberSelect.value;
  const current = $("input:checked", slotGrid)?.value;
  const slots = slotsFor(day, barber, bookingCombo.minutes);
  const signature = JSON.stringify([day, barber, slots]);
  if (signature === slotSignature) return;
  const sameSelection = slotGrid.dataset.day === day && slotGrid.dataset.barber === barber;
  const focused = slotGrid.contains(document.activeElement);
  const focusedTime = focused ? document.activeElement.value : null;
  Object.assign(slotGrid.dataset, { day, barber });
  slotSignature = signature;

  slotGrid.replaceChildren(...slots.map(({ start, available }) => {
    const label = clockLabel(start);
    return makeChoice({
      name: "slot", value: String(start), label, disabled: !available,
      accessibleLabel: available ? label : `${label}, занято`,
      checked: sameSelection && available && String(start) === current
    });
  }));

  const hasSlots = slots.some(({ available }) => available);
  slotHint.hidden = !slots.some(({ available }) => !available);
  slotEmpty.hidden = hasSlots;
  slotEmpty.textContent = hasSlots ? "" : "На этот день свободных слотов нет. Выбери другой день или мастера.";
  confirmButton.toggleAttribute("disabled", !hasSlots);
  if (focused) {
    const options = $$("input:enabled", slotGrid);
    (options.find((input) => input.value === focusedTime) || options[0] || $("input:checked", dayGrid))?.focus();
  }
}

function openBooking(button) {
  const combo = calculateCombo();
  bookingCombo = combo.minutes ? combo : calculateCombo(true);
  opener = button;
  bookingForm.reset();
  bookingForm.hidden = false;
  ticket.hidden = true;
  bookingError.hidden = true;
  $("#booking-title").textContent = "Занять кресло";
  dayGrid.replaceChildren();
  slotGrid.replaceChildren();
  daySignature = "";
  slotSignature = "";
  const chosen = barbers.find(({ id }) => id === button.dataset.book);
  barberSelect.value = (chosen || bookingCombo.barber).id;
  const details = document.createElement("strong");
  details.textContent = `${money(bookingCombo.cost)} · ${bookingCombo.minutes} мин`;
  $("#booking-combo").replaceChildren(bookingCombo.services.map(({ title }) => title).join(" + "), details);
  updateDays();
  updateSlots();
  dialog.showModal();
  dialog.scrollTop = 0;
  $("#booking-title").focus();
}

document.addEventListener("click", (event) => {
  const button = event.target.closest("[data-book]");
  if (button && !dialog.open) openBooking(button);
});
$(".close-drawer").addEventListener("click", () => dialog.close());
$("#ticket-done").addEventListener("click", () => dialog.close());
dialog.addEventListener("close", () => opener?.focus());
let pointerOnBackdrop = false;
dialog.addEventListener("pointerdown", (event) => { pointerOnBackdrop = event.target === dialog; });
dialog.addEventListener("click", (event) => {
  if (event.target === dialog && pointerOnBackdrop) dialog.close();
  pointerOnBackdrop = false;
});
bookingForm.addEventListener("change", (event) => {
  if (event.target.name === "day") {
    daySignature = `${businessTime().day}/${event.target.value}`;
  }
  bookingError.hidden = true;
  updateSlots();
});
$("#booking-name").addEventListener("input", (event) => event.target.setCustomValidity(""));

function drawTicketMark(code) {
  const canvas = $("#ticket-qr");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const size = 21;
  const cell = 4;
  const margin = 16;
  ctx.fillStyle = "#f2f2f2";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#111111";
  let seed = [...code].reduce((value, char) => (Math.imul(value, 31) + char.charCodeAt(0)) >>> 0, 17);
  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      if ((row < 8 && (col < 8 || col > 12)) || (row > 12 && col < 8)) continue;
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      if (seed >>> 31) ctx.fillRect(margin + col * cell, margin + row * cell, cell, cell);
    }
  }
  [[0, 0], [14, 0], [0, 14]].forEach(([x, y]) => {
    ctx.fillStyle = "#111111";
    ctx.fillRect(margin + x * cell, margin + y * cell, 7 * cell, 7 * cell);
    ctx.fillStyle = "#f2f2f2";
    ctx.fillRect(margin + (x + 1) * cell, margin + (y + 1) * cell, 5 * cell, 5 * cell);
    ctx.fillStyle = "#111111";
    ctx.fillRect(margin + (x + 2) * cell, margin + (y + 2) * cell, 3 * cell, 3 * cell);
  });
}

function showTicket(record, name) {
  $("#ticket-code").textContent = record.code;
  $("#ticket-name").textContent = name;
  $("#ticket-date").textContent = `${fullDate.format(offsetDay(record.day))}, ${clockLabel(record.start)}–${clockLabel(record.end)}`;
  $("#ticket-barber").textContent = barbers.find(({ id }) => id === record.barber).name;
  $("#ticket-services").textContent = bookingCombo.services.map(({ title }) => title).join(" + ");
  $("#ticket-price").textContent = money(bookingCombo.cost);
  drawTicketMark(record.code);
  bookingForm.hidden = true;
  ticket.hidden = false;
  dialog.scrollTop = 0;
  $("#ticket-heading").focus();
}

function reserve(day, barber, start, duration) {
  const now = businessTime();
  const records = readBookings().filter((record) => record.day >= now.day);
  const available = slotsFor(day, barber, duration, now, records).some((slot) => slot.available && slot.start === start);
  if (!available) return null;
  let code;
  do {
    const bytes = crypto.getRandomValues(new Uint8Array(4));
    code = "BN-" + [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("").toUpperCase();
  } while (records.some((record) => record.code === code));
  const record = { day, barber, start, end: start + duration, code };
  saveBookings([...records, record]);
  return record;
}

let submitting = false;
bookingForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (submitting) return;
  const nameInput = $("#booking-name");
  const name = nameInput.value.trim();
  if (!name) {
    nameInput.setCustomValidity("Введи своё имя.");
    nameInput.reportValidity();
    return;
  }
  const time = $("input:checked", slotGrid);
  if (!time) {
    bookingError.textContent = "Выбери свободное время.";
    bookingError.hidden = false;
    $("input:enabled", slotGrid)?.focus();
    return;
  }
  const day = bookingForm.elements.day.value;
  const barber = barberSelect.value;
  const duration = bookingCombo.minutes;
  submitting = true;
  confirmButton.disabled = true;
  confirmButton.setAttribute("aria-busy", "true");
  try {
    const commit = () => reserve(day, barber, Number(time.value), duration);
    const record = !memoryOnly && navigator.locks ? await navigator.locks.request(storageKey, commit) : commit();
    if (record) {
      showTicket(record, name);
      updateChairStatus();
    } else {
      updateDays();
      slotSignature = "";
      updateSlots();
      bookingError.textContent = "Это время уже недоступно. Выбери другой слот.";
      bookingError.hidden = false;
    }
  } catch {
    bookingError.textContent = "Не удалось создать талон. Попробуй ещё раз.";
    bookingError.hidden = false;
  } finally {
    submitting = false;
    confirmButton.removeAttribute("aria-busy");
    confirmButton.disabled = !$("input:enabled", slotGrid);
  }
});

function refreshSchedule() {
  updateChairStatus();
  if (dialog.open && !bookingForm.hidden && !submitting) {
    updateDays();
    updateSlots();
  }
}

refreshSchedule();
setInterval(refreshSchedule, 1000);
window.addEventListener("storage", (event) => {
  if (event.key === storageKey || event.key === null) refreshSchedule();
});
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refreshSchedule();
});

const magnetic = $(".magnetic");
const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
magnetic.addEventListener("pointermove", (event) => {
  if (reducedMotion.matches || !finePointer.matches || event.pointerType === "touch") return;
  const box = magnetic.getBoundingClientRect();
  magnetic.style.setProperty("--mag-x", `${(event.clientX - box.left - box.width / 2) * .16}px`);
  magnetic.style.setProperty("--mag-y", `${(event.clientY - box.top - box.height / 2) * .3}px`);
});
magnetic.addEventListener("pointerleave", () => {
  magnetic.style.removeProperty("--mag-x");
  magnetic.style.removeProperty("--mag-y");
});

if ("IntersectionObserver" in window && !reducedMotion.matches) {
  const observer = new IntersectionObserver((entries) => {
    entries.filter(({ isIntersecting }) => isIntersecting).forEach(({ target }) => {
      target.classList.remove("reveal-pending");
      observer.unobserve(target);
    });
  }, { threshold: .12 });
  $$("[data-reveal]").forEach((section) => {
    if (section.getBoundingClientRect().top > innerHeight + 20) {
      section.classList.add("reveal-pending");
      observer.observe(section);
    }
  });
  document.addEventListener("focusin", (event) => {
    const section = event.target.closest(".reveal-pending");
    if (section) {
      section.classList.remove("reveal-pending");
      observer.unobserve(section);
    }
  });
}
