const STORAGE_KEY = "storywell-project-v1";
const categories = ["characters", "places", "lore"];
const categoryLabels = { characters: "Characters", places: "Places", lore: "Lore & notes" };
const categorySingular = { characters: "character", places: "place", lore: "lore note" };
const categoryIcons = { characters: "♙", places: "⌖", lore: "✧" };
const starterProject = {
  title: "The Salt Between Stars",
  dailyGoal: 500,
  activeChapter: "chapter-1",
  activeCategory: "characters",
  chapters: [
    {
      id: "chapter-1",
      title: "The lighthouse at low tide",
      summary: "Mara returns to the island after ten years and finds the lighthouse lamp burning, though nobody has lived there since her father's disappearance.",
      body: "The tide had gone out far enough to show the old road.\n\nMara stood at the edge of the harbor with salt drying on her coat and watched the causeway unspool from the water. It had not been there when she left. Or perhaps she had simply never stayed long enough to see it.\n\nAt the top of the hill, the lighthouse turned its white eye toward the open sea.\n\nHer father had been missing for ten years. The light had been dark for eleven.\n\nShe started walking."
    },
    {
      id: "chapter-2",
      title: "A room full of maps",
      summary: "Inside the lighthouse, Mara discovers her father's charts have been altered with a coast that should not exist.",
      body: ""
    }
  ],
  world: {
    characters: [
      { id: "person-1", name: "Mara Venn", description: "Cartographer, 29. Left Bellwether Island at nineteen. Measures every room before she enters it. Keeps her father's brass compass in her coat pocket." },
      { id: "person-2", name: "Jonas Vale", description: "The island's ferryman. Patient in the way of someone who has watched the same horizon for a very long time." }
    ],
    places: [
      { id: "place-1", name: "Bellwether Island", description: "A narrow island of black rock and salt grass. The old road to the lighthouse appears only at the lowest tides." },
      { id: "place-2", name: "The north lighthouse", description: "Built from dark stone above the harbor. Its lamp was decommissioned eleven years ago. The keeper's room smells faintly of oranges." }
    ],
    lore: [
      { id: "lore-1", name: "The ninth tide", description: "Once every nine years, the sea retreats farther than the charts predict. Islanders leave a lantern in every window." }
    ]
  }
};

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const makeId = (prefix) => `${prefix}-${globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`}`;
let project;
let currentView = "manuscript";
let editingEntryId = null;
let toastTimer;
let saveTimer;

function isProject(value) {
  return value && typeof value.title === "string" && Array.isArray(value.chapters) &&
    value.chapters.length > 0 && value.chapters.every((chapter) =>
      chapter && typeof chapter.id === "string" && typeof chapter.title === "string" &&
      typeof chapter.body === "string" && typeof chapter.summary === "string"
    ) && value.world && categories.every((category) => Array.isArray(value.world[category]) &&
      value.world[category].every((entry) => entry && typeof entry.id === "string" &&
        typeof entry.name === "string" && typeof entry.description === "string"));
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("visible"), 2600);
}

function setSaveStatus(text, state = "") {
  const status = $("#save-status");
  status.textContent = text;
  status.className = `save-status${state ? ` ${state}` : ""}`;
}

function persist() {
  setSaveStatus("Saving…", "saving");
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
      setSaveStatus("Saved on this device");
    } catch (error) {
      setSaveStatus("Could not save", "error");
      showToast("Your browser couldn't save this project. Download a backup to keep your changes.");
      console.error("Could not save the Storywell project.", error);
    }
  }, 250);
}

function activeChapter() {
  return project.chapters.find((chapter) => chapter.id === project.activeChapter) || project.chapters[0];
}

function wordCount(text) {
  return (text.match(/\b[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu) || []).length;
}

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function renderChapterNavigation() {
  const query = $("#chapter-search").value.trim().toLocaleLowerCase();
  const list = $("#chapter-list");
  const chapters = project.chapters.filter((chapter) =>
    `${chapter.title} ${chapter.body} ${chapter.summary}`.toLocaleLowerCase().includes(query)
  );
  $("#chapter-count").textContent = project.chapters.length;
  list.innerHTML = chapters.length ? chapters.map((chapter) => {
    const number = project.chapters.indexOf(chapter) + 1;
    return `<li><button type="button" class="chapter-item${chapter.id === project.activeChapter ? " active" : ""}" data-chapter-id="${escapeHtml(chapter.id)}" ${chapter.id === project.activeChapter ? 'aria-current="true"' : ""}><span class="chapter-number">${String(number).padStart(2, "0")}</span><span class="chapter-item-title">${escapeHtml(chapter.title || "Untitled chapter")}</span></button></li>`;
  }).join("") : '<li class="empty-list">No chapters found.</li>';
}

function renderEditor() {
  const chapter = activeChapter();
  project.activeChapter = chapter.id;
  $("#chapter-title").value = chapter.title;
  $("#chapter-body").value = chapter.body;
  $("#breadcrumb-chapter").textContent = chapter.title || "Untitled chapter";
  const count = wordCount(chapter.body);
  $("#chapter-word-count").textContent = `${count.toLocaleString()} ${count === 1 ? "word" : "words"}`;
  $("#reading-time").textContent = `${Math.max(1, Math.ceil(count / 220))} min read`;
  updateGoal();
}

function updateGoal() {
  const count = wordCount(activeChapter().body);
  const goal = Math.max(1, Number(project.dailyGoal) || 500);
  $("#goal-progress").textContent = count.toLocaleString();
  $("#daily-goal").value = goal;
  $("#goal-bar").style.width = `${Math.min(100, (count / goal) * 100)}%`;
  $("#goal-message").textContent = count >= goal ? "Lovely work. You made it!" : count ? "Every word is a beginning." : "A blank page is full of possibility.";
}

function renderOutline() {
  $("#outline-list").innerHTML = project.chapters.map((chapter, index) => {
    const count = wordCount(chapter.body);
    return `<article class="outline-card" data-outline-id="${escapeHtml(chapter.id)}">
      <div class="outline-card-top">
        <span class="outline-index">${String(index + 1).padStart(2, "0")}</span>
        <input class="outline-title" aria-label="Chapter ${index + 1} title" value="${escapeHtml(chapter.title)}" maxlength="120">
        <div class="outline-controls">
          <button type="button" data-move="-1" aria-label="Move chapter up" title="Move up" ${index === 0 ? "disabled" : ""}>↑</button>
          <button type="button" data-move="1" aria-label="Move chapter down" title="Move down" ${index === project.chapters.length - 1 ? "disabled" : ""}>↓</button>
        </div>
      </div>
      <textarea class="outline-summary" aria-label="Chapter ${index + 1} outline notes" placeholder="What happens in this chapter?">${escapeHtml(chapter.summary)}</textarea>
      <div class="outline-card-footer"><span>${count.toLocaleString()} words in manuscript</span><button type="button" data-open-chapter>Open chapter →</button></div>
    </article>`;
  }).join("");
}

function renderWorld() {
  const category = project.activeCategory;
  const entries = project.world[category];
  $$(".world-tab").forEach((tab) => {
    const active = tab.dataset.category === category;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
  });
  $("#world-grid").setAttribute("aria-labelledby", `tab-${category}`);
  categories.forEach((key) => {
    $(`#${key}-count`).textContent = project.world[key].length;
  });
  $("#world-grid").innerHTML = entries.length ? entries.map((entry) =>
    `<article class="world-card" data-category="${category}" data-entry-id="${escapeHtml(entry.id)}">
      <div class="world-card-head"><span class="world-symbol" aria-hidden="true">${categoryIcons[category]}</span>
        <div><h2>${escapeHtml(entry.name)}</h2></div>
        <div class="world-actions"><button type="button" data-edit-entry>Edit</button><button type="button" data-delete-entry aria-label="Delete ${escapeHtml(entry.name)}">Delete</button></div>
      </div>
      <p>${escapeHtml(entry.description || "No details yet. Add a note to remember what makes this special.")}</p>
    </article>`
  ).join("") : `<div class="world-empty"><strong>A little room for wonder.</strong>No ${categoryLabels[category].toLocaleLowerCase()} yet. Add your first entry when you're ready.</div>`;
}

function renderReference() {
  const groups = [
    ["characters", "People"],
    ["places", "Places"]
  ];
  $("#reference-content").innerHTML = groups.map(([category, label]) => {
    const entries = project.world[category].slice(0, 3);
    return `<div class="reference-group"><span class="reference-label">${label}</span>${entries.length
      ? entries.map((entry) => `<button class="reference-item" type="button" data-reference-category="${category}"><span>✦</span>${escapeHtml(entry.name)}</button>`).join("")
      : '<span class="reference-empty">Nothing added yet</span>'}</div>`;
  }).join("");
}

function renderAll() {
  $("#project-title").value = project.title;
  renderChapterNavigation();
  renderEditor();
  renderOutline();
  renderWorld();
  renderReference();
}

function setView(view) {
  currentView = view;
  $$(".view").forEach((section) => { section.hidden = section.id !== `${view}-view`; });
  $$(".rail-link").forEach((button) => {
    const active = button.dataset.view === view;
    button.classList.toggle("active", active);
    if (active) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
  $("#chapter-navigation").hidden = view !== "manuscript";
  $("#right-rail").hidden = view !== "manuscript";
  document.body.classList.toggle("on-world-view", view === "world");
}

function addChapter() {
  const chapter = {
    id: makeId("chapter"),
    title: `Chapter ${project.chapters.length + 1}`,
    summary: "",
    body: ""
  };
  project.chapters.push(chapter);
  project.activeChapter = chapter.id;
  renderAll();
  setView("manuscript");
  $("#chapter-title").focus();
  $("#chapter-title").select();
  persist();
}

function moveChapter(chapterId, offset) {
  const index = project.chapters.findIndex((chapter) => chapter.id === chapterId);
  const next = index + offset;
  if (index < 0 || next < 0 || next >= project.chapters.length) return;
  [project.chapters[index], project.chapters[next]] = [project.chapters[next], project.chapters[index]];
  renderAll();
  persist();
}

function downloadFile(filename, contents, type) {
  const url = URL.createObjectURL(new Blob([contents], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function safeFilename(title, extension) {
  const slug = title.toLocaleLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "story";
  return `${slug}.${extension}`;
}

function exportMarkdown() {
  const sections = [`# ${project.title}`, ""];
  for (const chapter of project.chapters) {
    sections.push(`## ${chapter.title || "Untitled chapter"}`, "");
    if (chapter.summary) sections.push(`> **Outline:** ${chapter.summary}`, "");
    sections.push(chapter.body, "");
  }
  sections.push("---", "", "# World bible", "");
  for (const category of categories) {
    sections.push(`## ${categoryLabels[category]}`, "");
    for (const entry of project.world[category]) {
      sections.push(`### ${entry.name}`, "", entry.description, "");
    }
  }
  downloadFile(safeFilename(project.title, "md"), sections.join("\n"), "text/markdown;charset=utf-8");
  showToast("Manuscript exported as Markdown.");
}

function openEntryDialog(entryId = null) {
  editingEntryId = entryId;
  const entry = entryId ? project.world[project.activeCategory].find((item) => item.id === entryId) : null;
  $("#entry-dialog-title").textContent = entry ? "Edit entry" : `New ${categorySingular[project.activeCategory]}`;
  $("#entry-name").value = entry?.name || "";
  $("#entry-description").value = entry?.description || "";
  $("#entry-dialog").showModal();
  $("#entry-name").focus();
}

function saveEntry(event) {
  event.preventDefault();
  const name = $("#entry-name").value.trim();
  const description = $("#entry-description").value.trim();
  if (!name) {
    $("#entry-name").focus();
    return;
  }
  const entries = project.world[project.activeCategory];
  const existing = entries.find((entry) => entry.id === editingEntryId);
  if (existing) {
    existing.name = name;
    existing.description = description;
  } else {
    entries.push({ id: makeId(project.activeCategory), name, description });
  }
  $("#entry-dialog").close();
  renderWorld();
  renderReference();
  persist();
  showToast(existing ? "Entry updated." : "Entry added to your world bible.");
}

function formatSelection(format) {
  const editor = $("#chapter-body");
  const start = editor.selectionStart;
  const end = editor.selectionEnd;
  const selected = editor.value.slice(start, end);
  let replacement;
  let cursorOffset;
  if (format === "bold" || format === "italic") {
    const marker = format === "bold" ? "**" : "*";
    replacement = selected ? `${marker}${selected}${marker}` : `${marker}${marker}`;
    cursorOffset = selected ? replacement.length : marker.length;
  } else if (format === "quote") {
    const text = selected || "A line worth remembering.";
    replacement = text.split("\n").map((line) => `> ${line}`).join("\n");
    cursorOffset = replacement.length;
  } else {
    replacement = "\n\n* * *\n\n";
    cursorOffset = replacement.length;
  }
  editor.setRangeText(replacement, start, end, "end");
  if (!selected && (format === "bold" || format === "italic")) {
    editor.setSelectionRange(start + cursorOffset, start + cursorOffset);
  }
  editor.focus();
  activeChapter().body = editor.value;
  updateEditorMetrics();
  renderChapterNavigation();
  persist();
}

function updateEditorMetrics() {
  const count = wordCount(activeChapter().body);
  $("#chapter-word-count").textContent = `${count.toLocaleString()} ${count === 1 ? "word" : "words"}`;
  $("#reading-time").textContent = `${Math.max(1, Math.ceil(count / 220))} min read`;
  updateGoal();
}

function downloadBackup() {
  downloadFile(safeFilename(project.title, "json"), JSON.stringify(project, null, 2), "application/json");
  showToast("Project backup downloaded.");
}

async function importBackup(file) {
  try {
    const imported = JSON.parse(await file.text());
    if (!isProject(imported)) throw new Error("The file doesn't contain a valid Storywell project.");
    if (!confirm("Import this project and replace the work currently saved in this browser?")) return;
    project = imported;
    project.activeChapter = project.chapters.some((chapter) => chapter.id === project.activeChapter)
      ? project.activeChapter : project.chapters[0].id;
    project.activeCategory = categories.includes(project.activeCategory) ? project.activeCategory : "characters";
    renderAll();
    persist();
    showToast("Project imported.");
  } catch (error) {
    showToast(error instanceof SyntaxError ? "That file isn't valid JSON." : error.message);
  } finally {
    $("#import-file").value = "";
  }
}

function initialize() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const savedProject = JSON.parse(stored);
      if (!isProject(savedProject)) throw new Error("The saved project is incomplete.");
      project = savedProject;
      if (!project.chapters.some((chapter) => chapter.id === project.activeChapter)) {
        project.activeChapter = project.chapters[0].id;
      }
      if (!categories.includes(project.activeCategory)) project.activeCategory = "characters";
    } else {
      project = structuredClone(starterProject);
    }
  } catch (error) {
    project = structuredClone(starterProject);
    setSaveStatus("Could not load saved work", "error");
    showToast("Saved work could not be read. Your previous data was left untouched.");
    console.error("Could not load the Storywell project.", error);
  }

  renderAll();
  setView("manuscript");

  $$(".rail-link").forEach((button) => button.addEventListener("click", () => setView(button.dataset.view)));
  $("#right-rail").addEventListener("click", (event) => {
    const reference = event.target.closest("[data-reference-category]");
    if (!reference && !event.target.closest(".reference-link")) return;
    setView("world");
    if (reference) {
      project.activeCategory = reference.dataset.referenceCategory;
      renderWorld();
    }
  });
  $("#chapter-list").addEventListener("click", (event) => {
    const button = event.target.closest("[data-chapter-id]");
    if (!button) return;
    project.activeChapter = button.dataset.chapterId;
    renderEditor();
    renderChapterNavigation();
    setView("manuscript");
    persist();
  });
  $("#chapter-search").addEventListener("input", renderChapterNavigation);
  $("#add-chapter").addEventListener("click", addChapter);
  $("#outline-add-chapter").addEventListener("click", addChapter);
  $("#chapter-title").addEventListener("input", (event) => {
    activeChapter().title = event.target.value;
    $("#breadcrumb-chapter").textContent = event.target.value || "Untitled chapter";
    renderChapterNavigation();
    persist();
  });
  $("#chapter-body").addEventListener("input", (event) => {
    activeChapter().body = event.target.value;
    updateEditorMetrics();
    renderChapterNavigation();
    persist();
  });
  $("#project-title").addEventListener("input", (event) => {
    project.title = event.target.value;
    persist();
  });
  $("#daily-goal").addEventListener("change", (event) => {
    project.dailyGoal = Math.max(1, Math.min(100000, Number(event.target.value) || 500));
    updateGoal();
    persist();
  });
  $("#outline-list").addEventListener("input", (event) => {
    const card = event.target.closest("[data-outline-id]");
    const chapter = project.chapters.find((item) => item.id === card?.dataset.outlineId);
    if (!chapter) return;
    if (event.target.matches(".outline-title")) {
      chapter.title = event.target.value;
      if (chapter.id === project.activeChapter) {
        $("#chapter-title").value = chapter.title;
        $("#breadcrumb-chapter").textContent = chapter.title || "Untitled chapter";
      }
      renderChapterNavigation();
    }
    if (event.target.matches(".outline-summary")) chapter.summary = event.target.value;
    persist();
  });
  $("#outline-list").addEventListener("click", (event) => {
    const card = event.target.closest("[data-outline-id]");
    if (!card) return;
    if (event.target.closest("[data-move]")) moveChapter(card.dataset.outlineId, Number(event.target.closest("[data-move]").dataset.move));
    if (event.target.closest("[data-open-chapter]")) {
      project.activeChapter = card.dataset.outlineId;
      renderEditor();
      renderChapterNavigation();
      setView("manuscript");
    }
    if (event.target.closest("[data-delete-outline]")) deleteChapter(card.dataset.outlineId);
  });
  $$(".world-tab").forEach((tab) => tab.addEventListener("click", () => {
    project.activeCategory = tab.dataset.category;
    renderWorld();
    persist();
  }));
  $("#add-world-entry").addEventListener("click", () => openEntryDialog());
  $("#world-grid").addEventListener("click", (event) => {
    const card = event.target.closest("[data-entry-id]");
    if (!card) return;
    const entryId = card.dataset.entryId;
    if (event.target.closest("[data-edit-entry]")) openEntryDialog(entryId);
    if (event.target.closest("[data-delete-entry]")) {
      const entry = project.world[project.activeCategory].find((item) => item.id === entryId);
      if (!entry || !confirm(`Delete “${entry.name}” from your world bible?`)) return;
      project.world[project.activeCategory] = project.world[project.activeCategory].filter((item) => item.id !== entryId);
      renderWorld();
      renderReference();
      persist();
      showToast("Entry deleted.");
    }
  });
  $("#entry-form").addEventListener("submit", saveEntry);
  $("#close-dialog").addEventListener("click", () => $("#entry-dialog").close());
  $("#cancel-entry").addEventListener("click", () => $("#entry-dialog").close());
  $("#entry-dialog").addEventListener("click", (event) => {
    if (event.target === $("#entry-dialog")) $("#entry-dialog").close();
  });
  $$(".format-toolbar [data-format]").forEach((button) => button.addEventListener("click", () => formatSelection(button.dataset.format)));
  $("#delete-chapter").addEventListener("click", () => deleteChapter(project.activeChapter));
  $("#export-button").addEventListener("click", exportMarkdown);
  $("#backup-button").addEventListener("click", downloadBackup);
  $("#import-file").addEventListener("change", (event) => {
    const [file] = event.target.files;
    if (file) importBackup(file);
  });
  $("#focus-button").addEventListener("click", () => {
    const active = document.body.classList.toggle("focus-mode");
    $("#focus-button").setAttribute("aria-pressed", String(active));
    $("#focus-button").textContent = active ? "Exit focus" : "Focus mode";
  });
  $("#fullscreen-button").addEventListener("click", (event) => {
    const expanded = $(".editor-column").classList.toggle("is-expanded");
    event.currentTarget.setAttribute("aria-pressed", String(expanded));
  });
  $("#import-button").addEventListener("click", () => $("#import-file").click());
  document.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
      event.preventDefault();
      clearTimeout(saveTimer);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
        setSaveStatus("Saved on this device");
        showToast("All changes saved.");
      } catch (error) {
        setSaveStatus("Could not save", "error");
        showToast("Could not save. Download a backup to keep your changes.");
        console.error("Could not save the Storywell project.", error);
      }
    }
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      setView("manuscript");
      $("#chapter-search").focus();
    }
    if (event.key === "Escape") {
      $(".editor-column")?.classList.remove("is-expanded");
      $("#fullscreen-button").setAttribute("aria-pressed", "false");
    }
  });
}

function deleteChapter(chapterId) {
  if (project.chapters.length === 1) {
    showToast("Keep at least one chapter in your manuscript.");
    return;
  }
  const chapter = project.chapters.find((item) => item.id === chapterId);
  if (!chapter || !confirm(`Delete “${chapter.title || "Untitled chapter"}” and its manuscript text?`)) return;
  project.chapters = project.chapters.filter((item) => item.id !== chapterId);
  if (project.activeChapter === chapterId) project.activeChapter = project.chapters[0].id;
  renderAll();
  showToast("Chapter deleted.");
  persist();
}

initialize();
