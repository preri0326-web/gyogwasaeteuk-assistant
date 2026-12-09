const subjectSelect = document.getElementById("subject");
const gradeSelect = document.getElementById("grade");
const classSelect = document.getElementById("classNumber");
const studentArea = document.getElementById("studentArea");
const outputArea = document.getElementById("outputArea");
const settingsDialog = document.getElementById("settingsDialog");
const settingsMessage = document.getElementById("settingsMessage");
const syncText = document.getElementById("syncText");

const CONFIG_KEY = "gyogwasaeteuk-sheets-config";
const SHEETS_SCOPE = "https://www.googleapis.com/auth/spreadsheets.readonly";
let rosterRows = [];
let activityRows = [];
let selectedStudent = null;
let accessToken = "";

function loadConfig() {
  try {
    const saved = JSON.parse(localStorage.getItem(CONFIG_KEY) || "{}");
    document.getElementById("spreadsheetId").value = saved.spreadsheet || "";
    document.getElementById("oauthClientId").value = saved.clientId || "";
    document.getElementById("studentsTab").value = saved.studentsTab || "학생명단";
    document.getElementById("activitiesTab").value = saved.activitiesTab || "활동";
  } catch (error) {
    console.error("Saved Sheets settings could not be loaded", error);
    settingsMessage.textContent = "저장된 설정을 읽지 못했습니다. 다시 입력해주세요.";
  }
}

function getFormConfig() {
  const input = document.getElementById("spreadsheetId").value.trim();
  const match = input.match(/\/spreadsheets\/d\/([\w-]+)/);
  const spreadsheet = match ? match[1] : input;
  return {
    spreadsheet,
    clientId: document.getElementById("oauthClientId").value.trim(),
    studentsTab: document.getElementById("studentsTab").value.trim(),
    activitiesTab: document.getElementById("activitiesTab").value.trim()
  };
}

function saveSettings(showMessage = true) {
  const config = getFormConfig();
  if (!config.spreadsheet || !config.clientId || !config.studentsTab || !config.activitiesTab) {
    settingsMessage.textContent = "시트 ID, OAuth 클라이언트 ID, 두 탭 이름을 모두 입력해주세요.";
    return false;
  }
  localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
  if (showMessage) settingsMessage.textContent = "설정을 이 브라우저에 저장했습니다.";
  return true;
}

function showMessage(container, text) {
  container.replaceChildren();
  const message = document.createElement("p");
  message.className = "empty-message";
  message.textContent = text;
  container.append(message);
}

function normalize(value) {
  return String(value ?? "").trim().replace(/학년|반/g, "");
}

function extractRows(values, requiredHeaders, tabName) {
  if (!Array.isArray(values) || values.length === 0) {
    throw new Error(`'${tabName}' 탭에 헤더 행과 데이터가 있는지 확인해주세요.`);
  }
  const headers = values[0].map((header) => String(header).trim());
  const missing = requiredHeaders.filter((header) => !headers.includes(header));
  if (missing.length) {
    throw new Error(`'${tabName}' 탭에 필요한 열이 없습니다: ${missing.join(", ")}`);
  }
  return values.slice(1).filter((row) => row.some((value) => String(value ?? "").trim())).map((row) => {
    const record = {};
    headers.forEach((header, index) => {
      if (header) record[header] = String(row[index] ?? "").trim();
    });
    return record;
  });
}

async function waitForGoogleIdentity() {
  const started = Date.now();
  while (!window.google?.accounts?.oauth2) {
    if (Date.now() - started > 10000) throw new Error("Google 로그인 라이브러리를 불러오지 못했습니다. 새로고침 후 다시 시도해주세요.");
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}

async function requestAccessToken(clientId) {
  await waitForGoogleIdentity();
  return new Promise((resolve, reject) => {
    const tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: SHEETS_SCOPE,
      callback: (response) => {
        if (response.error) reject(new Error(`Google 인증 실패: ${response.error}`));
        else resolve(response.access_token);
      },
      error_callback: (error) => reject(new Error(`Google 로그인 창을 열지 못했습니다: ${error.message || error.type}`))
    });
    tokenClient.requestAccessToken({ prompt: "consent" });
  });
}

async function readTab(config, token, tabName) {
  const range = encodeURIComponent(`'${tabName.replace(/'/g, "''")}'!A:Z`);
  const endpoint = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(config.spreadsheet)}/values/${range}`;
  const response = await fetch(endpoint, { headers: { Authorization: `Bearer ${token}` } });
  const payload = await response.json();
  if (!response.ok) {
    const detail = payload.error?.message || response.statusText;
    throw new Error(`'${tabName}' 탭을 읽지 못했습니다: ${detail}`);
  }
  return payload.values || [];
}

async function connectAndLoad() {
  settingsMessage.textContent = "";
  if (!saveSettings(false)) return;
  const config = getFormConfig();
  const button = document.getElementById("connectGoogle");
  button.disabled = true;
  button.textContent = "Google 연결 중...";
  try {
    accessToken = await requestAccessToken(config.clientId);
    const [studentValues, activityValues] = await Promise.all([
      readTab(config, accessToken, config.studentsTab),
      readTab(config, accessToken, config.activitiesTab)
    ]);
    const nextRoster = extractRows(studentValues, ["학년", "반", "번호", "이름"], config.studentsTab);
    const nextActivities = extractRows(activityValues, ["학년", "반", "번호", "과목", "활동내용"], config.activitiesTab);
    rosterRows = nextRoster;
    activityRows = nextActivities;
    localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
    syncText.textContent = `${rosterRows.length}명 연동됨`;
    settingsMessage.textContent = `연결 완료: 학생 ${rosterRows.length}명, 활동 기록 ${activityRows.length}건을 읽었습니다.`;
    renderStudents();
  } catch (error) {
    accessToken = "";
    console.error("Google Sheets connection failed", error);
    settingsMessage.textContent = error.message || "시트 연결에 실패했습니다.";
    syncText.textContent = "연동 설정";
  } finally {
    button.disabled = false;
    button.textContent = "Google 계정 연결 및 시트 불러오기";
  }
}

function renderStudents() {
  selectedStudent = null;
  showMessage(outputArea, "왼쪽에서 작성할 학생을 선택해주세요.");
  if (!gradeSelect.value || !classSelect.value) {
    showMessage(studentArea, "학년과 학급을 선택해주세요.");
    return;
  }
  if (!rosterRows.length) {
    showMessage(studentArea, "상단의 연동 설정에서 Google 계정을 연결해주세요.");
    return;
  }

  const students = rosterRows.filter((student) =>
    normalize(student["학년"]) === normalize(gradeSelect.value) &&
    normalize(student["반"]) === normalize(classSelect.value)
  );
  if (!students.length) {
    showMessage(studentArea, "이 학년·학급의 학생이 시트에 없습니다.");
    return;
  }

  const list = document.createElement("div");
  list.className = "student-list";
  students.forEach((student) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "student-button";
    button.textContent = student["이름"];
    button.addEventListener("click", () => selectStudent(student, button));
    list.append(button);
  });
  studentArea.replaceChildren(list);
}

function selectStudent(student, button) {
  document.querySelectorAll(".student-button").forEach((item) => item.classList.remove("active"));
  button.classList.add("active");
  selectedStudent = student;
  generateRecord();
}

function generateRecord() {
  if (!selectedStudent) return;
  const subject = subjectSelect.value;
  const matches = activityRows.filter((row) =>
    normalize(row["학년"]) === normalize(selectedStudent["학년"]) &&
    normalize(row["반"]) === normalize(selectedStudent["반"]) &&
    normalize(row["번호"]) === normalize(selectedStudent["번호"]) &&
    row["과목"] === subject
  );
  const activities = matches.map((row) => row["활동내용"]).filter(Boolean);
  const observations = matches.map((row) => row["관찰내용"]).filter(Boolean);
  const competencies = matches.map((row) => row["성장/역량"]).filter(Boolean);
  const parts = [];
  if (activities.length) parts.push(`주요 활동: ${activities.join(" · ")}`);
  if (observations.length) parts.push(`관찰 내용: ${observations.join(" · ")}`);
  if (competencies.length) parts.push(`성장·역량: ${competencies.join(" · ")}`);
  const text = parts.length ? parts.join("\n") : `${subject} 과목의 활동 기록이 시트에 없습니다.`;

  outputArea.replaceChildren();
  const wrap = document.createElement("div");
  wrap.className = "result-wrap";
  const meta = document.createElement("div");
  meta.className = "result-meta";
  const studentLabel = document.createElement("strong");
  studentLabel.textContent = `${selectedStudent["학년"]}학년 ${selectedStudent["반"]}반 · ${selectedStudent["이름"]}`;
  const recordCount = document.createElement("span");
  recordCount.textContent = `${subject} · 시트 기록 ${matches.length}건`;
  meta.append(studentLabel, recordCount);

  const textarea = document.createElement("textarea");
  textarea.className = "result-text";
  textarea.id = "resultText";
  textarea.setAttribute("aria-label", "세특 내용");
  textarea.value = text;

  const actions = document.createElement("div");
  actions.className = "action-row";
  const copyButton = document.createElement("button");
  copyButton.type = "button";
  copyButton.className = "action-button";
  copyButton.textContent = "복사하기";
  copyButton.addEventListener("click", copyResult);
  const refreshButton = document.createElement("button");
  refreshButton.type = "button";
  refreshButton.className = "action-button primary";
  refreshButton.textContent = "시트 내용 다시 불러오기";
  refreshButton.addEventListener("click", generateRecord);
  actions.append(copyButton, refreshButton);
  wrap.append(meta, textarea, actions);
  outputArea.append(wrap);
}

async function copyResult() {
  const text = document.getElementById("resultText").value;
  try {
    await navigator.clipboard.writeText(text);
    const button = document.querySelector(".action-button");
    button.textContent = "복사 완료";
    setTimeout(() => { button.textContent = "복사하기"; }, 1200);
  } catch (error) {
    console.error("Clipboard write failed", error);
    const textarea = document.getElementById("resultText");
    textarea.select();
    settingsMessage.textContent = "복사 권한이 없어 내용을 선택했습니다. Ctrl+C로 복사해주세요.";
  }
}

document.getElementById("syncStatus").addEventListener("click", () => {
  loadConfig();
  settingsMessage.textContent = "";
  settingsDialog.showModal();
});
document.getElementById("closeSettings").addEventListener("click", () => settingsDialog.close());
document.getElementById("saveSettings").addEventListener("click", () => saveSettings(true));
document.getElementById("connectGoogle").addEventListener("click", connectAndLoad);
gradeSelect.addEventListener("change", renderStudents);
classSelect.addEventListener("change", renderStudents);
subjectSelect.addEventListener("change", () => { if (selectedStudent) generateRecord(); });

loadConfig();
