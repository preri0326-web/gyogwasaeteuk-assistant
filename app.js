const studentsByClass = {
  "1-1": ["김도윤", "김서연", "박지민", "이수현", "이준호", "장민지", "최예린", "한지우"],
  "1-2": ["강민서", "고은우", "노유진", "문채원", "서준", "오지호", "윤다인", "임서윤"],
  "2-1": ["권하린", "김태양", "박소율", "송현우", "안시우", "정유나", "조민준", "홍예은"],
  "2-2": ["배지호", "신가연", "유하늘", "이로하", "이선우", "전예빈", "황도현"],
  "3-1": ["김나윤", "박서진", "서아린", "이현서", "정다온", "최지훈", "한가람"],
};

const subjectTemplates = {
  영어: [
    "영어 수업에서 {topic} 주제를 중심으로 어휘와 표현을 익히고 자신의 생각을 영어로 설명함.",
    "활동 과정에서 근거를 제시하며 발표하고, 모둠의 의견을 조율하는 협업적 태도를 보임.",
    "교과 내용을 생활 속 상황과 연결해 영어로 표현하는 능력과 의사소통 역량을 발전시킴."
  ],
  국어: [
    "국어 수업에서 {topic} 주제의 글을 읽고 핵심 내용과 작가의 관점을 비교하여 분석함.",
    "근거를 바탕으로 자신의 주장과 주제에 대한 비판적 질문을 논리적으로 제시함.",
    "토의 과정에서 상대방의 의견을 경청하고 새로운 관점을 반영하는 자세를 보임."
  ],
  수학: [
    "수학 활동에서 {topic} 문제를 해결하며 조건을 정확히 파악하고 다양한 풀이를 비교함.",
    "계산 결과의 타당성을 검증하고 논리적 근거를 갖추어 해결 과정을 설명함.",
    "친구의 풀이를 분석하여 오개념을 확인하고 보완하는 협력적 탐구 태도를 보임."
  ],
  과학: [
    "과학 탐구에서 {topic} 주제를 설정하고 가설을 세워 실험 과정과 변인을 통제함.",
    "측정 자료를 표와 그래프를 활용해 분석하고 관찰 내용에서 합리적인 결론을 도출함.",
    "탐구 결과의 오차와 한계를 평가하고 후속 탐구 방향을 제안함."
  ],
  사회: [
    "사회 수업에서 {topic} 현상을 여러 지역과 사회적 관점으로 살펴 관련 자료를 분석함.",
    "사실과 의견을 구분하며 특정 관점의 배경과 영향을 논리적으로 설명함.",
    "탐구 결과를 바탕으로 해결 방안을 제안하고 공동체의 책임을 고려함."
  ],
  정보: [
    "정보 수업의 {topic} 활동에서 문제 해결 절차를 설계하고 프로그램을 구현함.",
    "입력·처리·출력 과정을 점검하며 예외 상황에 대응하도록 코드를 개선함.",
    "완성 과정에서 디버깅과 협업을 통해 결과물의 효율성과 정확성을 높임."
  ]
};

const subjectTopics = {
  영어: "영어 의사소통",
  국어: "비판적 읽기와 표현",
  수학: "문제 해결",
  과학: "탐구와 과학적 사고",
  사회: "사회 문제 분석",
  정보: "컴퓨팅 사고"
};

const subjectSelect = document.getElementById("subject");
const gradeSelect = document.getElementById("grade");
const classSelect = document.getElementById("classNumber");
const studentArea = document.getElementById("studentArea");
const outputArea = document.getElementById("outputArea");

let selectedStudent = null;

function renderStudents() {
  const key = `${gradeSelect.value}-${classSelect.value}`;
  selectedStudent = null;
  outputArea.innerHTML = '<p class="empty-message">왼쪽에서 작성할 학생을 선택해주세요.</p>';

  if (!gradeSelect.value || !classSelect.value) {
    studentArea.innerHTML = '<p class="empty-message">학년과 학급을 먼저 선택해주세요.</p>';
    return;
  }

  const students = studentsByClass[key];
  if (!students) {
    studentArea.innerHTML = '<p class="empty-message">해당 학년과 학급의 학생 명단이 없습니다.</p>';
    return;
  }

  studentArea.innerHTML = `
    <div class="student-list">
      ${students.map((name) => `<button class="student-button" type="button" data-name="${name}">${name}</button>`).join("")}
    </div>
  `;

  document.querySelectorAll(".student-button").forEach((button) => {
    button.addEventListener("click", () => selectStudent(button));
  });
}

function selectStudent(button) {
  document.querySelectorAll(".student-button").forEach((item) => item.classList.remove("active"));
  button.classList.add("active");
  selectedStudent = button.dataset.name;
  generateRecord();
}

function generateRecord() {
  const subject = subjectSelect.value;
  const topic = subjectTopics[subject];
  const sentences = subjectTemplates[subject].map((sentence) => sentence.replace("{topic}", topic));
  const text = `${sentences.join(" ")} ${selectedStudent} 학생은 수업 과정에서 배운 내용을 스스로 적용하고 학습 목표를 달성하는 데 적극적으로 참여함.`;

  outputArea.innerHTML = `
    <div class="result-wrap">
      <div class="result-meta">
        <strong>${gradeSelect.value}학년 ${classSelect.value}반 · ${selectedStudent}</strong>
        <span>${subject}</span>
      </div>
      <textarea class="result-text" id="resultText" aria-label="세특 내용">${text}</textarea>
      <div class="action-row">
        <button class="action-button" type="button" id="copyButton">복사하기</button>
        <button class="action-button primary" type="button" id="regenerateButton">다시 생성</button>
      </div>
    </div>
  `;

  document.getElementById("copyButton").addEventListener("click", copyResult);
  document.getElementById("regenerateButton").addEventListener("click", generateRecord);
}

async function copyResult() {
  const text = document.getElementById("resultText").value;
  try {
    await navigator.clipboard.writeText(text);
    const button = document.getElementById("copyButton");
    button.textContent = "복사 완료";
    setTimeout(() => (button.textContent = "복사하기"), 1200);
  } catch {
    document.getElementById("resultText").select();
  }
}

gradeSelect.addEventListener("change", renderStudents);
classSelect.addEventListener("change", renderStudents);
subjectSelect.addEventListener("change", () => {
  if (selectedStudent) generateRecord();
});