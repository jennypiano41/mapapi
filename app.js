const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";
const OSRM_URL = "https://router.project-osrm.org/route/v1/driving";
const MIN_GEOCODE_INTERVAL = 1100;

const fields = {
  origin: createField("origin"),
  destination: createField("destination"),
};

const measureButton = document.querySelector("#measure-button");
const formMessage = document.querySelector("#form-message");
const distanceCard = document.querySelector("#distance-card");
let lastGeocodeAt = 0;
let geocodeQueue = Promise.resolve();
let routeRequestId = 0;

function createField(name) {
  const container = document.querySelector(`[data-field="${name}"]`);
  const input = container.querySelector("input");
  const button = container.querySelector(".search-button");
  const status = container.querySelector(".field-status");
  const results = container.querySelector(".results");
  const selected = container.querySelector(".selected-place");
  let place = null;
  let requestId = 0;

  button.addEventListener("click", () => searchPlaces(name));
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      searchPlaces(name);
    }
  });
  input.addEventListener("input", () => {
    requestId += 1;
    place = null;
    selected.hidden = true;
    results.hidden = true;
    status.className = "field-status";
    status.textContent = "장소 이름이나 주소를 입력해 주세요.";
    updateMeasureButton();
    hideDistance();
  });

  return {
    button,
    input,
    name,
    results,
    selected,
    status,
    get place() { return place; },
    set place(value) { place = value; },
    nextRequest() { requestId += 1; return requestId; },
    isCurrent(id) { return requestId === id; },
  };
}

function searchPlaces(name) {
  const field = fields[name];
  const query = field.input.value.trim();
  const requestId = field.nextRequest();
  field.results.hidden = true;
  field.results.replaceChildren();
  field.place = null;
  field.selected.hidden = true;
  updateMeasureButton();
  hideDistance();

  if (query.length < 2) {
    setStatus(field, "두 글자 이상 입력해 주세요.", "error");
    field.input.focus();
    return;
  }

  setStatus(field, "장소를 찾고 있어요...");
  field.button.disabled = true;

  geocodeQueue = geocodeQueue
    .catch(() => {})
    .then(async () => {
      const wait = Math.max(0, MIN_GEOCODE_INTERVAL - (Date.now() - lastGeocodeAt));
      if (wait) await new Promise((resolve) => window.setTimeout(resolve, wait));
      if (!field.isCurrent(requestId)) return;
      lastGeocodeAt = Date.now();
      const url = new URL(NOMINATIM_URL);
      url.search = new URLSearchParams({
        q: query,
        format: "jsonv2",
        addressdetails: "1",
        limit: "5",
        "accept-language": "ko",
      });
      const response = await fetch(url);
      if (!response.ok) throw new Error("장소 검색 서비스에 연결할 수 없습니다.");
      return response.json();
    })
    .then((places) => {
      if (!field.isCurrent(requestId) || !places) return;
      if (places.length === 0) {
        setStatus(field, "검색 결과가 없어요. 다른 이름으로 검색해 주세요.", "error");
        return;
      }
      renderResults(field, places);
      setStatus(field, "검색 결과에서 정확한 장소를 선택해 주세요.");
      field.results.hidden = false;
    })
    .catch((error) => {
      if (field.isCurrent(requestId)) setStatus(field, error.message, "error");
    })
    .finally(() => {
      if (field.isCurrent(requestId)) field.button.disabled = false;
    });
}

function renderResults(field, places) {
  const fragment = document.createDocumentFragment();
  for (const place of places) {
    const item = document.createElement("li");
    const option = document.createElement("button");
    option.type = "button";
    option.className = "result-option";
    option.textContent = place.display_name;
    option.addEventListener("click", () => selectPlace(field, place));
    item.append(option);
    fragment.append(item);
  }
  field.results.replaceChildren(fragment);
}

function selectPlace(field, place) {
  field.place = {
    lat: Number(place.lat),
    lon: Number(place.lon),
    label: place.display_name,
  };
  field.input.value = place.name || place.display_name.split(",")[0];
  field.results.hidden = true;

  const label = document.createElement("span");
  label.textContent = place.display_name;
  const clear = document.createElement("button");
  clear.type = "button";
  clear.className = "clear-selection";
  clear.setAttribute("aria-label", `선택한 ${field.name === "origin" ? "출발지" : "도착지"} 지우기`);
  clear.textContent = "×";
  clear.addEventListener("click", () => {
    field.input.value = "";
    field.input.dispatchEvent(new Event("input", { bubbles: true }));
    field.input.focus();
  });
  field.selected.replaceChildren(label, clear);
  field.selected.hidden = false;
  setStatus(field, "장소를 선택했어요.", "success");
  updateMeasureButton();
  hideDistance();
}

function setStatus(field, message, type = "") {
  field.status.className = `field-status${type ? ` ${type}` : ""}`;
  field.status.textContent = message;
}

function updateMeasureButton() {
  measureButton.disabled = !(fields.origin.place && fields.destination.place);
}

function hideDistance() {
  routeRequestId += 1;
  distanceCard.hidden = true;
  formMessage.textContent = "";
  measureButton.querySelector("span").textContent = "거리 확인하기";
}

measureButton.addEventListener("click", async () => {
  const { origin, destination } = fields;
  if (!origin.place || !destination.place) return;

  const requestId = ++routeRequestId;
  const startPlace = origin.place;
  const endPlace = destination.place;
  measureButton.disabled = true;
  measureButton.querySelector("span").textContent = "경로를 계산하고 있어요...";
  formMessage.textContent = "";
  distanceCard.hidden = true;

  try {
    const start = `${startPlace.lon},${startPlace.lat}`;
    const end = `${endPlace.lon},${endPlace.lat}`;
    const url = `${OSRM_URL}/${encodeURIComponent(start)};${encodeURIComponent(end)}?overview=false&steps=false`;
    const response = await fetch(url);
    if (!response.ok) throw new Error("경로 서비스에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.");
    const data = await response.json();
    if (data.code !== "Ok" || !data.routes || data.routes.length === 0) {
      throw new Error("두 장소 사이의 자동차 경로를 찾을 수 없습니다.");
    }
    if (requestId !== routeRequestId) return;

    const distance = data.routes[0].distance / 1000;
    document.querySelector("#distance-value").textContent = new Intl.NumberFormat("ko-KR", {
      maximumFractionDigits: 1,
      minimumFractionDigits: distance < 10 ? 1 : 0,
    }).format(distance);
    document.querySelector("#summary-origin").textContent = startPlace.label.split(",")[0];
    document.querySelector("#summary-destination").textContent = endPlace.label.split(",")[0];

    const mapUrl = new URL("https://www.openstreetmap.org/directions");
    mapUrl.searchParams.set("engine", "fossgis_osrm_car");
    mapUrl.searchParams.set("route", `${startPlace.lat},${startPlace.lon};${endPlace.lat},${endPlace.lon}`);
    document.querySelector("#map-link").href = mapUrl.toString();
    distanceCard.hidden = false;
  } catch (error) {
    if (requestId === routeRequestId) {
      formMessage.textContent = error.message || "거리를 계산하지 못했습니다. 다시 시도해 주세요.";
    }
  } finally {
    if (requestId === routeRequestId) {
      measureButton.querySelector("span").textContent = "거리 확인하기";
      updateMeasureButton();
    }
  }
});
