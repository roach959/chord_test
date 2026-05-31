const NOTES = ["C", "D", "E", "F", "G", "A", "B"];
const GROUPS = [
  { id: "large2", name: "大字二组", octave: 1 },
  { id: "large1", name: "大字一组", octave: 2 },
  { id: "large", name: "大字组", octave: 3 },
  { id: "small", name: "小字组", octave: 4 },
  { id: "small1", name: "小字一组", octave: 5 },
  { id: "small2", name: "小字二组", octave: 6 },
  { id: "small3", name: "小字三组", octave: 7 },
  { id: "small4", name: "小字四组", octave: 8 },
  { id: "small5", name: "小字五组", octave: 9 }
];

const DEFAULT_GROUP_ID = "large1";
const STAFF = {
  noteX: 430,
  topY: 115,
  bottomY: 235,
  step: 15,
  lineStartX: 170,
  lineEndX: 660,
  ledgerHalfWidth: 42,
  stemLength: 88
};

const noteIndex = new Map(NOTES.map((note, index) => [note, index]));
const groupGrid = document.querySelector("#group-grid");
const answerEl = document.querySelector("#answer");
const progressEl = document.querySelector("#progress");
const ledgerLinesEl = document.querySelector("#ledger-lines");
const noteHeadEl = document.querySelector("#note-head");
const noteStemEl = document.querySelector("#note-stem");
const mobileBackButton = document.querySelector("#mobile-back");
const appEl = document.querySelector("#app");

let selectedGroupIds = new Set([DEFAULT_GROUP_ID]);
let pool = [];
let history = [];
let currentIndex = -1;

function setup() {
  renderGroupControls();
  rebuildPool();
  pushNextQuestion();
  document.addEventListener("keydown", handleKeydown);
  mobileBackButton.addEventListener("click", (event) => {
    event.stopPropagation();
    goBack();
  });
  appEl.addEventListener("click", handleAppTap);
}

function renderGroupControls() {
  groupGrid.innerHTML = "";

  GROUPS.forEach((group) => {
    const label = document.createElement("label");
    label.className = "group-option";

    const input = document.createElement("input");
    input.type = "checkbox";
    input.name = "groups";
    input.value = group.id;
    input.checked = selectedGroupIds.has(group.id);
    input.addEventListener("change", handleGroupChange);

    const text = document.createElement("span");
    text.textContent = group.name;

    label.append(input, text);
    groupGrid.append(label);
  });
}

function handleGroupChange(event) {
  const input = event.currentTarget;

  if (input.checked) {
    selectedGroupIds.add(input.value);
  } else {
    selectedGroupIds.delete(input.value);
  }

  if (selectedGroupIds.size === 0) {
    selectedGroupIds.add(DEFAULT_GROUP_ID);
    const defaultInput = groupGrid.querySelector(`input[value="${DEFAULT_GROUP_ID}"]`);
    defaultInput.checked = true;
  }

  rebuildPool();
  history = [];
  currentIndex = -1;
  pushNextQuestion();
}

function rebuildPool() {
  pool = GROUPS
    .filter((group) => selectedGroupIds.has(group.id))
    .flatMap((group) =>
      NOTES.map((note) => ({
        note,
        groupId: group.id,
        groupName: group.name,
        octave: group.octave,
        pitchNumber: group.octave * 7 + noteIndex.get(note)
      }))
    );
}

function handleKeydown(event) {
  if (event.code === "Space") {
    event.preventDefault();
    revealOrAdvance();
  }

  if (event.key === "ArrowLeft") {
    event.preventDefault();
    goBack();
  }
}

function handleAppTap(event) {
  const interactive = event.target.closest("button, input, label, fieldset, aside");
  if (interactive) {
    return;
  }

  revealOrAdvance();
}

function revealOrAdvance() {
  const current = history[currentIndex];
  if (!current) {
    return;
  }

  if (!current.revealed) {
    current.revealed = true;
    render();
    return;
  }

  pushNextQuestion();
}

function goBack() {
  if (currentIndex <= 0) {
    return;
  }

  currentIndex -= 1;
  render();
}

function pushNextQuestion() {
  const previousQuestion = history[currentIndex]?.question;
  const nextQuestion = pickRandomQuestion(previousQuestion);

  history = history.slice(0, currentIndex + 1);
  history.push({
    question: nextQuestion,
    revealed: false
  });
  currentIndex = history.length - 1;
  render();
}

function pickRandomQuestion(previousQuestion) {
  if (pool.length === 1) {
    return pool[0];
  }

  let candidate = pool[Math.floor(Math.random() * pool.length)];
  while (previousQuestion && isSameQuestion(candidate, previousQuestion)) {
    candidate = pool[Math.floor(Math.random() * pool.length)];
  }
  return candidate;
}

function isSameQuestion(a, b) {
  return a.note === b.note && a.groupId === b.groupId;
}

function render() {
  const current = history[currentIndex];
  if (!current) {
    return;
  }

  renderStaff(current.question);
  renderAnswer(current);
  progressEl.textContent = `第 ${currentIndex + 1} 题`;
  mobileBackButton.disabled = currentIndex <= 0;
}

function renderAnswer(current) {
  if (current.revealed) {
    answerEl.textContent = `${current.question.note}，${current.question.groupName}`;
    answerEl.classList.remove("is-hidden");
    return;
  }

  answerEl.textContent = "按空格显示";
  answerEl.classList.add("is-hidden");
}

function renderStaff(question) {
  const y = pitchToY(question);
  const noteX = STAFF.noteX;
  const stemUp = y >= 170;
  const stemX = stemUp ? noteX + 22 : noteX - 22;
  const stemEndY = stemUp ? y - STAFF.stemLength : y + STAFF.stemLength;

  noteHeadEl.setAttribute("cy", y);
  noteHeadEl.setAttribute("transform", `rotate(-18 ${noteX} ${y})`);
  noteStemEl.setAttribute("x1", stemX);
  noteStemEl.setAttribute("x2", stemX);
  noteStemEl.setAttribute("y1", y);
  noteStemEl.setAttribute("y2", stemEndY);

  ledgerLinesEl.innerHTML = "";
  getLedgerLineYs(y).forEach((lineY) => {
    const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
    line.setAttribute("class", "ledger-line");
    line.setAttribute("x1", noteX - STAFF.ledgerHalfWidth);
    line.setAttribute("x2", noteX + STAFF.ledgerHalfWidth);
    line.setAttribute("y1", lineY);
    line.setAttribute("y2", lineY);
    ledgerLinesEl.append(line);
  });

  document.querySelector("#staff").setAttribute("viewBox", "0 0 760 330");
}

function pitchToY(question) {
  const bottomLineNote = noteIndex.get("E");
  const noteOffset = noteIndex.get(question.note) - bottomLineNote;
  return STAFF.bottomY - noteOffset * STAFF.step;
}

function getLedgerLineYs(noteY) {
  const ys = [];

  if (noteY < STAFF.topY) {
    for (let y = STAFF.topY - STAFF.step * 2; y >= noteY - 1; y -= STAFF.step * 2) {
      ys.push(y);
    }
  }

  if (noteY > STAFF.bottomY) {
    for (let y = STAFF.bottomY + STAFF.step * 2; y <= noteY + 1; y += STAFF.step * 2) {
      ys.push(y);
    }
  }

  return ys;
}
setup();
