const STORAGE_KEY = "myStartPageData_v2";

let state = {
  pages: [],
  currentPageId: null
};

const inputTabName = document.getElementById("inputTabName");
const inputTabUrl = document.getElementById("inputTabUrl");
const feedDetectStatus = document.getElementById("feedDetectStatus");
const pageSelect = document.getElementById("pageSelect");
const addPageBtn = document.getElementById("addPageBtn");
const renamePageBtn = document.getElementById("renamePageBtn");
const deletePageBtn = document.getElementById("deletePageBtn");
const groupsContainer = document.getElementById("groupsContainer");
const addGroupBtn = document.getElementById("addGroupBtn");
const exportBtn = document.getElementById("exportBtn");
const importBtn = document.getElementById("importBtn");
const importFileInput = document.getElementById("importFileInput");
const searchInput = document.getElementById("searchInput");

const modalOverlay = document.getElementById("modalOverlay");
const modalTitle = document.getElementById("modalTitle");
const modalForm = document.getElementById("modalForm");
const inputTitle = document.getElementById("inputTitle");
const inputLabel = document.getElementById("inputLabel");
const inputUrl = document.getElementById("inputUrl");

let modalContext = null;
let draggedGroupId = null;
let draggedLinkInfo = null; // { groupId, linkId }
let searchTerm = "";



function openAddTabModal(pageId, groupId) {
  modalContext = { type: "tab", mode: "add", pageId, groupId };
  modalTitle.textContent = "Add Tab";
  inputTitle.value = "";
  inputLabel.value = "";
  inputUrl.value = "";
  inputTabName.value = "";
  inputTabUrl.value = "";
  feedDetectStatus.style.display = "none";
  feedDetectStatus.textContent = "";

  document.getElementById("field-title").style.display = "none";
  document.getElementById("field-label").style.display = "none";
  document.getElementById("field-url").style.display = "none";
  document.getElementById("field-tab-name").style.display = "block";
  document.getElementById("field-tab-url").style.display = "block";

  modalOverlay.classList.remove("hidden");
  inputTabName.focus();
}

async function detectFeed(siteUrl) {
  const common = [
    "/feed",
    "/rss",
    "/rss.xml",
    "/feed/rss",
    "/feed/rss2",
    "/index.xml",
    "/feeds/posts/default"
  ];
  const proxy = "https://api.rss2json.com/v1/api.json?rss_url=";
  const base = siteUrl.replace(/\/$/, "");

  for (const path of common) {
    const testUrl = base + path;
    try {
      const res = await fetch(proxy + encodeURIComponent(testUrl));
      const data = await res.json();
      if (data.status === "ok" && Array.isArray(data.items) && data.items.length > 0) {
        return testUrl;
      }
    } catch (e) {
      // try next
    }
  }
  return null;
}


// ----- Storage -----

function loadState() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw) {
    try {
      state = JSON.parse(raw);
      return;
    } catch (e) {
      console.error("Failed to parse stored data", e);
    }
  }

  // Default data if nothing stored
  state = {
    pages: [
      {
        id: "home",
        name: "Home",
        groups: [
          {
            id: "news",
            title: "News",
            links: [
              { id: "1", label: "ABC News", url: "https://www.abc.net.au/news" },
              { id: "2", label: "Guardian AU", url: "https://www.theguardian.com/au" }
            ]
          }
        ]
      }
    ],
    currentPageId: "home"
  };
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

// ----- Helpers -----

function createId(prefix) {
  return prefix + "_" + Math.random().toString(36).slice(2, 9);
}

function getCurrentPage() {
  return state.pages.find(p => p.id === state.currentPageId) || state.pages[0] || null;
}

// ----- Rendering -----

function renderPageSelect() {
  pageSelect.innerHTML = "";
  state.pages.forEach(page => {
    const opt = document.createElement("option");
    opt.value = page.id;
    opt.textContent = page.name;
    if (page.id === state.currentPageId) {
      opt.selected = true;
    }
    pageSelect.appendChild(opt);
  });
}

function renderGroups() {
  const page = getCurrentPage();
  groupsContainer.innerHTML = "";

  if (!page) {
    const msg = document.createElement("p");
    msg.textContent = "No pages. Add one to get started.";
    groupsContainer.appendChild(msg);
    return;
  }

  page.groups.forEach(group => {
    const groupEl = document.createElement("div");
    groupEl.className = "group";
    groupEl.dataset.groupId = group.id;
    groupEl.draggable = true;

    // drag events for group
    groupEl.addEventListener("dragstart", e => {
      draggedGroupId = group.id;
      groupEl.classList.add("dragging");
      e.dataTransfer.effectAllowed = "move";
    });

    groupEl.addEventListener("dragend", () => {
      draggedGroupId = null;
      groupEl.classList.remove("dragging");
    });

    groupEl.addEventListener("dragover", e => {
      if (!draggedGroupId || draggedLinkInfo) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
    });

    groupEl.addEventListener("drop", e => {
      if (!draggedGroupId || draggedLinkInfo) return;
      e.preventDefault();
      handleGroupDrop(group.id);
    });

    const header = document.createElement("div");
    header.className = "group-header";

    const titleContainer = document.createElement("div");
    titleContainer.className = "group-title-container";

    const handle = document.createElement("span");
handle.className = "group-handle";
handle.textContent = "⋮⋮";

const titleEl = document.createElement("div");
titleEl.className = "group-title";
titleEl.textContent = group.title;

const collapseBtn = document.createElement("span");
collapseBtn.className = "collapse-btn";
collapseBtn.textContent = group.collapsed ? "▶" : "▼";
collapseBtn.title = group.collapsed ? "Expand" : "Collapse";
collapseBtn.addEventListener("click", e => {
  e.stopPropagation();
  group.collapsed = !group.collapsed;
  saveState();
  renderGroups();
});

titleContainer.appendChild(handle);
titleContainer.appendChild(collapseBtn);
titleContainer.appendChild(titleEl);


    const actions = document.createElement("div");
    actions.className = "group-actions";

    const addLinkBtn = document.createElement("button");
    addLinkBtn.textContent = "+ Link";
    addLinkBtn.addEventListener("click", () =>
      openLinkModal("add", page.id, group.id)
    );

    const editBtn = document.createElement("button");
    editBtn.textContent = "Edit";
    editBtn.addEventListener("click", () =>
      openGroupModal("edit", page.id, group.id)
    );

    const deleteBtn = document.createElement("button");
    deleteBtn.textContent = "Del";
    deleteBtn.classList.add("danger");
    deleteBtn.addEventListener("click", () =>
      deleteGroup(page.id, group.id)
    );

    actions.appendChild(addLinkBtn);
    actions.appendChild(editBtn);
    actions.appendChild(deleteBtn);

    header.appendChild(titleContainer);

    // If tabbed group, render tabs between title and actions
if (group.type === "tabbed" && Array.isArray(group.tabs)) {
  const tabsBar = document.createElement("div");
  tabsBar.className = "tabs-bar";

group.tabs.forEach((tab, index) => {
  const tabWrapper = document.createElement("div");
  tabWrapper.className = "tab-wrapper";

  const tabBtn = document.createElement("button");
  tabBtn.type = "button";
  tabBtn.textContent = tab.title;
  tabBtn.className = "tab-btn";
  if (index === (group.activeTabIndex || 0)) {
    tabBtn.classList.add("active");
  }
  tabBtn.addEventListener("click", () => {
    group.activeTabIndex = index;
    saveState();
    renderGroups();
  });

  const deleteTabBtn = document.createElement("button");
  deleteTabBtn.type = "button";
  deleteTabBtn.textContent = "×";
  deleteTabBtn.className = "tab-delete-btn";
  deleteTabBtn.title = "Delete this tab";
  deleteTabBtn.addEventListener("click", e => {
    e.stopPropagation();
    if (!confirm("Delete tab \"" + tab.title + "\"?")) return;
    group.tabs.splice(index, 1);
    if (group.tabs.length === 0) {
      group.activeTabIndex = 0;
    } else {
      group.activeTabIndex = Math.min(group.activeTabIndex || 0, group.tabs.length - 1);
    }
    saveState();
    renderGroups();
  });

  tabWrapper.appendChild(tabBtn);
  tabWrapper.appendChild(deleteTabBtn);
  tabsBar.appendChild(tabWrapper);
});


  const addTabBtn = document.createElement("button");
  addTabBtn.type = "button";
  addTabBtn.textContent = "+ Tab";
  addTabBtn.className = "tab-btn add-tab-btn";
  addTabBtn.addEventListener("click", () => {
    openAddTabModal(page.id, group.id);
  });
  tabsBar.appendChild(addTabBtn);

  header.appendChild(tabsBar);
}


    header.appendChild(actions);

    const ul = document.createElement("ul");
    ul.className = "links-list";

    // allow link drop on whole list
    ul.addEventListener("dragover", e => {
      if (!draggedLinkInfo) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
    });

    ul.addEventListener("drop", e => {
      if (!draggedLinkInfo) return;
      e.preventDefault();
      const targetLi = e.target.closest("li");
      handleLinkDrop(group.id, targetLi ? targetLi.dataset.linkId : null);
    });

    // Decide which links to show: simple vs tabbed
    let linksToShow = [];

    if (group.type === "tabbed" && Array.isArray(group.tabs)) {
      const idx = group.activeTabIndex || 0;
      const activeTab = group.tabs[idx] || group.tabs[0];
      if (activeTab) {
        linksToShow = activeTab.links || [];
      }
    } else {
      // default simple group
      linksToShow = group.links || [];
    }

    const filteredLinks = linksToShow.filter(link => {
      if (!searchTerm) return true;
      const haystack = (link.label + " " + link.url).toLowerCase();
      return haystack.includes(searchTerm);
    });

    filteredLinks.forEach(link => {
      const li = document.createElement("li");
      li.dataset.linkId = link.id;
      li.draggable = true;

      li.addEventListener("dragstart", e => {
        draggedLinkInfo = { groupId: group.id, linkId: link.id };
        li.classList.add("dragging");
        e.dataTransfer.effectAllowed = "move";
      });

      li.addEventListener("dragend", () => {
        draggedLinkInfo = null;
        li.classList.remove("dragging");
      });

      li.addEventListener("dragover", e => {
        if (!draggedLinkInfo) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
      });

      li.addEventListener("drop", e => {
        if (!draggedLinkInfo) return;
        e.preventDefault();
        handleLinkDrop(group.id, link.id);
      });

      const main = document.createElement("div");
      main.className = "link-main";

      const linkHandle = document.createElement("span");
      linkHandle.className = "link-handle";
      linkHandle.textContent = "⋮";

const a = document.createElement("a");
a.href = link.url;
a.target = "_blank";

const favicon = document.createElement("img");
favicon.className = "link-favicon";
try {
  const domain = new URL(link.url).hostname;
  favicon.src = "https://www.google.com/s2/favicons?domain=" + domain + "&sz=32";
} catch (e) {
  favicon.style.display = "none";
}
favicon.onerror = function() { this.style.display = "none"; };

const linkText = document.createElement("span");
linkText.textContent = link.label || link.url;

a.appendChild(favicon);
a.appendChild(linkText);

main.appendChild(linkHandle);
main.appendChild(a);


      const linkActions = document.createElement("div");
      linkActions.className = "link-actions";

      const editLinkBtn = document.createElement("button");
      editLinkBtn.textContent = "Edit";
      editLinkBtn.addEventListener("click", () =>
        openLinkModal("edit", page.id, group.id, link.id)
      );

      const deleteLinkBtn = document.createElement("button");
      deleteLinkBtn.textContent = "X";
      deleteLinkBtn.classList.add("danger");
      deleteLinkBtn.addEventListener("click", () =>
        deleteLink(page.id, group.id, link.id)
      );

      linkActions.appendChild(editLinkBtn);
      linkActions.appendChild(deleteLinkBtn);

      li.appendChild(main);
      li.appendChild(linkActions);
      ul.appendChild(li);
    });

       groupEl.appendChild(header);

       if (!group.collapsed) {
                 groupEl.appendChild(ul);
}

       groupsContainer.appendChild(groupEl);

  });

  // drop group at end of container
  groupsContainer.addEventListener("dragover", e => {
    if (!draggedGroupId || draggedLinkInfo) return;
    e.preventDefault();
  });

  groupsContainer.addEventListener("drop", e => {
    if (!draggedGroupId || draggedLinkInfo) return;
    e.preventDefault();
    handleGroupDrop(null);
  });
}

function render() {
  renderPageSelect();
  renderGroups();
}

// ----- Drag helpers -----

function handleGroupDrop(targetGroupId) {
  const page = getCurrentPage();
  if (!page) return;
  if (!draggedGroupId || draggedGroupId === targetGroupId) return;

  const groups = page.groups;
  const fromIndex = groups.findIndex(g => g.id === draggedGroupId);
  if (fromIndex === -1) return;

  const [moved] = groups.splice(fromIndex, 1);

  if (!targetGroupId) {
    groups.push(moved);
  } else {
    const toIndex = groups.findIndex(g => g.id === targetGroupId);
    if (toIndex === -1) {
      groups.push(moved);
    } else {
      groups.splice(toIndex, 0, moved);
    }
  }

  saveState();
  renderGroups();
}

function handleLinkDrop(targetGroupId, targetLinkId) {
  const page = getCurrentPage();
  if (!page) return;
  if (!draggedLinkInfo) return;

  const { groupId: fromGroupId, linkId } = draggedLinkInfo;
  if (!linkId) return;

  const fromGroup = page.groups.find(g => g.id === fromGroupId);
  const toGroup = page.groups.find(g => g.id === targetGroupId);
  if (!fromGroup || !toGroup) return;

  // Support simple and tabbed links moving within same group type only
  const fromLinks = getGroupLinksArray(fromGroup);
  const toLinks = getGroupLinksArray(toGroup);
  if (!fromLinks || !toLinks) return;

  const fromIndex = fromLinks.findIndex(l => l.id === linkId);
  if (fromIndex === -1) return;

  const [moved] = fromLinks.splice(fromIndex, 1);

  if (!targetLinkId) {
    toLinks.push(moved);
  } else {
    const toIndex = toLinks.findIndex(l => l.id === targetLinkId);
    if (toIndex === -1) {
      toLinks.push(moved);
    } else {
      toLinks.splice(toIndex, 0, moved);
    }
  }

  saveState();
  renderGroups();
}

function getGroupLinksArray(group) {
  if (group.type === "tabbed" && Array.isArray(group.tabs)) {
    const idx = group.activeTabIndex || 0;
    const activeTab = group.tabs[idx] || group.tabs[0];
    if (!activeTab) return null;
    if (!activeTab.links) activeTab.links = [];
    return activeTab.links;
  } else {
    if (!group.links) group.links = [];
    return group.links;
  }
}

// ----- Modal handling -----

function openGroupModal(mode, pageId, groupId = null) {
  modalContext = { type: "group", mode, pageId, groupId };
  const page = state.pages.find(p => p.id === pageId);
  let titleValue = "";

  if (mode === "edit" && page) {
    const group = page.groups.find(g => g.id === groupId);
    if (group) {
      titleValue = group.title;
    }
  }

  modalTitle.textContent = mode === "add" ? "Add Group" : "Edit Group";
  inputTitle.value = titleValue;
  inputLabel.value = "";
  inputUrl.value = "";

  document.getElementById("field-title").style.display = "block";
  document.getElementById("field-label").style.display = "none";
  document.getElementById("field-url").style.display = "none";
  document.getElementById("field-tab-name").style.display = "none";
  document.getElementById("field-tab-url").style.display = "none";
  if (feedDetectStatus) feedDetectStatus.style.display = "none";

  modalOverlay.classList.remove("hidden");
  inputTitle.focus();
}


function openLinkModal(mode, pageId, groupId, linkId = null) {
  modalContext = { type: "link", mode, pageId, groupId, linkId };
  const page = state.pages.find(p => p.id === pageId);
  let labelValue = "";
  let urlValue = "";

  if (mode === "edit" && page) {
    const group = page.groups.find(g => g.id === groupId);
    const linksArray = group ? getGroupLinksArray(group) : null;
    if (linksArray) {
      const link = linksArray.find(l => l.id === linkId);
      if (link) {
        labelValue = link.label;
        urlValue = link.url;
      }
    }
  }

  modalTitle.textContent = mode === "add" ? "Add Link" : "Edit Link";
  inputTitle.value = "";
  inputLabel.value = labelValue;
  inputUrl.value = urlValue;

  document.getElementById("field-title").style.display = "none";
  document.getElementById("field-label").style.display = "block";
  document.getElementById("field-url").style.display = "block";
  document.getElementById("field-tab-name").style.display = "none";
     document.getElementById("field-tab-url").style.display = "none";
     if (feedDetectStatus) feedDetectStatus.style.display = "none";

  modalOverlay.classList.remove("hidden");
  inputLabel.focus();
}



function closeModal() {
  modalOverlay.classList.add("hidden");
  modalContext = null;
}


modalOverlay.addEventListener("click", e => {
  if (e.target === modalOverlay) {
    closeModal();
  }
});

modalForm.addEventListener("submit", async e => {
  e.preventDefault();
  if (!modalContext) return;

  if (modalContext.type === "group") {
    const title = inputTitle.value.trim();
    if (!title) return;
    if (modalContext.mode === "add") {
      addGroup(modalContext.pageId, title);
    } else {
      updateGroup(modalContext.pageId, modalContext.groupId, title);
    }
    closeModal();
  } else if (modalContext.type === "link") {
    const label = (inputLabel.value || "").trim();
    const url = inputUrl.value.trim();
    if (!url) {
      alert("Please enter a URL.");
      return;
    }
    if (modalContext.mode === "add") {
      addLink(modalContext.pageId, modalContext.groupId, {
        label: label || url,
        url
      });
    } else {
      updateLink(
        modalContext.pageId,
        modalContext.groupId,
        modalContext.linkId,
        { label: label || url, url }
      );
    }
    closeModal();
  } else if (modalContext.type === "tab") {
    const tabName = inputTabName.value.trim();
    let siteUrl = inputTabUrl.value.trim();
    if (!tabName || !siteUrl) {
      alert("Please enter both a tab name and site URL.");
      return;
    }
    if (!siteUrl.startsWith("http")) siteUrl = "https://" + siteUrl;

    feedDetectStatus.style.display = "block";
    feedDetectStatus.textContent = "Detecting RSS feed...";

    const feedUrl = await detectFeed(siteUrl);

    if (feedUrl) {
      feedDetectStatus.textContent = "Feed found: " + feedUrl;
    } else {
      feedDetectStatus.textContent = "No feed found - tab will be added without a feed.";
    }

    const page = state.pages.find(p => p.id === modalContext.pageId);
    if (!page) { closeModal(); return; }
    const group = page.groups.find(g => g.id === modalContext.groupId);
    if (!group) { closeModal(); return; }

    const newTab = {
      id: createId("tab"),
      title: tabName,
      links: [{
        id: createId("link"),
        label: tabName,
        url: siteUrl
      }],
      feedUrl: feedUrl || null
    };

    group.tabs.push(newTab);
    group.activeTabIndex = group.tabs.length - 1;
    saveState();
    closeModal();
    renderGroups();
  }
});


// ----- Page operations -----

addPageBtn.addEventListener("click", () => {
  const name = prompt("Page name:");
  if (!name) return;
  const id = createId("page");
  state.pages.push({ id, name, groups: [] });
  state.currentPageId = id;
  saveState();
  render();
});

renamePageBtn.addEventListener("click", () => {
  const page = getCurrentPage();
  if (!page) return;
  const name = prompt("New page name:", page.name);
  if (!name) return;
  page.name = name;
  saveState();
  render();
});

deletePageBtn.addEventListener("click", () => {
  const page = getCurrentPage();
  if (!page) return;
  if (!confirm(`Delete page "${page.name}"?`)) return;

  state.pages = state.pages.filter(p => p.id !== page.id);
  if (state.pages.length > 0) {
    state.currentPageId = state.pages[0].id;
  } else {
    state.currentPageId = null;
  }
  saveState();
  render();
});

pageSelect.addEventListener("change", () => {
  state.currentPageId = pageSelect.value;
  saveState();
  renderGroups();
});

// ----- Group operations -----

function addGroup(pageId, title) {
  const page = state.pages.find(p => p.id === pageId);
  if (!page) return;
  page.groups.push({
    id: createId("group"),
    title,
    type: "simple",
    links: []
  });
  saveState();
  renderGroups();
}

function updateGroup(pageId, groupId, title) {
  const page = state.pages.find(p => p.id === pageId);
  if (!page) return;
  const group = page.groups.find(g => g.id === groupId);
  if (!group) return;
  group.title = title;
  saveState();
  renderGroups();
}

function deleteGroup(pageId, groupId) {
  const page = state.pages.find(p => p.id === pageId);
  if (!page) return;
  if (!confirm("Delete this group?")) return;
  page.groups = page.groups.filter(g => g.id !== groupId);
  saveState();
  renderGroups();
}

addGroupBtn.addEventListener("click", () => {
  const page = getCurrentPage();
  if (!page) {
    alert("Create a page first.");
    return;
  }
  openGroupModal("add", page.id);
});

// ----- Link operations -----

function addLink(pageId, groupId, link) {
  const page = state.pages.find(p => p.id === pageId);
  if (!page) return;
  const group = page.groups.find(g => g.id === groupId);
  if (!group) return;
  const linksArray = getGroupLinksArray(group);
  if (!linksArray) return;
  linksArray.push({
    id: createId("link"),
    ...link
  });
  saveState();
  renderGroups();
}

function updateLink(pageId, groupId, linkId, link) {
  const page = state.pages.find(p => p.id === pageId);
  if (!page) return;
  const group = page.groups.find(g => g.id === groupId);
  if (!group) return;
  const linksArray = getGroupLinksArray(group);
  if (!linksArray) return;
  const existing = linksArray.find(l => l.id === linkId);
  if (!existing) return;
  existing.label = link.label;
  existing.url = link.url;
  saveState();
  renderGroups();
}

function deleteLink(pageId, groupId, linkId) {
  const page = state.pages.find(p => p.id === pageId);
  if (!page) return;
  const group = page.groups.find(g => g.id === groupId);
  if (!group) return;
  const linksArray = getGroupLinksArray(group);
  if (!linksArray) return;
  if (!confirm("Delete this link?")) return;

  if (group.type === "tabbed" && Array.isArray(group.tabs)) {
    const idx = group.activeTabIndex || 0;
    const activeTab = group.tabs[idx] || group.tabs[0];
    if (activeTab) {
      activeTab.links = activeTab.links.filter(l => l.id !== linkId);
    }
  } else {
    group.links = group.links.filter(l => l.id !== linkId);
  }

  saveState();
  renderGroups();
}

// ----- Export / Import -----

exportBtn.addEventListener("click", () => {
  const dataStr = JSON.stringify(state, null, 2);
  const blob = new Blob([dataStr], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = "start-page-backup.json";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
});

importBtn.addEventListener("click", () => {
  importFileInput.click();
});

importFileInput.addEventListener("change", () => {
  const file = importFileInput.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const imported = JSON.parse(e.target.result);
      if (!imported.pages || !Array.isArray(imported.pages)) {
        alert("Invalid file format.");
        return;
      }
      state = imported;
      saveState();
      render();
      alert("Imported successfully.");
    } catch (err) {
      console.error(err);
      alert("Failed to import file.");
    }
  };
  reader.readAsText(file);
});

// ----- Search -----

searchInput.addEventListener("input", e => {
  searchTerm = e.target.value.trim().toLowerCase();
  renderGroups();
});

// ----- Init -----
