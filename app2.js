const feedCache = {};
const RSS_PROXY = "https://api.rss2json.com/v1/api.json?api_key=a4nxtdleg4szrdv9f7vzqxwxl3yuyejkddjnnxbq&rss_url=";
const CACHE_TTL = 5 * 60 * 1000;

async function fetchFeed(feedUrl) {
  const now = Date.now();
  if (feedCache[feedUrl] && now - feedCache[feedUrl].fetchedAt < CACHE_TTL) {
    return feedCache[feedUrl].items;
  }
  try {
    const res = await fetch(RSS_PROXY + encodeURIComponent(feedUrl));
    const data = await res.json();
    if (data.status === "ok" && Array.isArray(data.items)) {
      feedCache[feedUrl] = { items: data.items.slice(0, 10), fetchedAt: now };
      return feedCache[feedUrl].items;
    }
  } catch (e) {
    console.error("Feed fetch failed:", feedUrl, e);
  }
  return [];
}

function formatPubDate(pubDate) {
  if (!pubDate) return "";
  try {
    // rss2json returns times in UTC without timezone info
    // append Z to tell JS to treat it as UTC, then display in AEDT
    const normalized = pubDate.replace(" ", "T") + "Z";
    const d = new Date(normalized);

    if (isNaN(d)) return "";
    const now = new Date();
    const diffMs = now - d;
    const diffMins = Math.floor(diffMs / 60000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return "just now";
    if (diffMins < 60) return diffMins + "m ago";

    // today - show clock time
    if (diffDays < 1) {
      return d.toLocaleTimeString("en-AU", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Australia/Sydney" });
    }



    // yesterday
    if (diffDays < 2) return "Yesterday";

    // within a week
    if (diffDays < 7) return diffDays + "d ago";

    // older
    return d.toLocaleDateString("en-AU", { day: "numeric", month: "short" });
  } catch (e) {
    return "";
  }
}


function renderFeedIntoEl(feedEl, feedUrl) {
  feedEl.innerHTML = ">Loading headlines...</li>";
  fetchFeed(feedUrl).then(function(items) {
    feedEl.innerHTML = "";
    if (!items.length) {
      feedEl.innerHTML = ">No headlines found.</li>";
      return;
    }
    items.forEach(function(item) {
      const li = document.createElement("li");
      li.className = "feed-item";
      const a = document.createElement("a");
      a.href = item.link;
      a.textContent = item.title;
      a.target = "_blank";
      a.className = "feed-headline";
      const dateSpan = document.createElement("span");
      dateSpan.className = "feed-date";
      dateSpan.textContent = formatPubDate(item.pubDate);
      li.appendChild(a);
      li.appendChild(dateSpan);
      feedEl.appendChild(li);
    });
  });
}

function appendFeeds(forceRefresh) {
  const page = getCurrentPage();
  if (!page) return;
  page.groups.forEach(function(group) {
    const groupEl = document.querySelector("[data-group-id='" + group.id + "']");
    if (!groupEl) return;
    if (group.collapsed) return;

    // handle simple feed groups
    if (group.type === "feed" && group.feedUrl) {
      if (forceRefresh) delete feedCache[group.feedUrl];
      const existing = groupEl.querySelector(".feed-list");
      if (existing) existing.remove();

      // add site link to group header if not already there
      if (!groupEl.querySelector(".feed-site-link")) {
        const titleEl = groupEl.querySelector(".group-title");
        if (titleEl) {
          const siteLink = document.createElement("a");
          siteLink.href = group.siteUrl || "#";
          siteLink.target = "_blank";
          siteLink.className = "feed-site-link";
          siteLink.textContent = "↗";
          siteLink.title = "Visit site";
          titleEl.appendChild(siteLink);
        }
      }

      // add refresh button if not already there
      if (!groupEl.querySelector(".feed-refresh-btn")) {
        const actionsEl = groupEl.querySelector(".group-actions");
        if (actionsEl) {
          const refreshBtn = document.createElement("button");
          refreshBtn.type = "button";
          refreshBtn.textContent = "↻";
          refreshBtn.className = "feed-refresh-btn";
          refreshBtn.title = "Refresh feed";
          refreshBtn.addEventListener("click", function() {
            delete feedCache[group.feedUrl];
            refreshBtn.textContent = "...";
            refreshBtn.disabled = true;
            appendFeeds(true);
            setTimeout(function() {
              refreshBtn.textContent = "↻";
              refreshBtn.disabled = false;
            }, 2000);
          });
          actionsEl.insertBefore(refreshBtn, actionsEl.firstChild);
        }
      }

      const feedList = document.createElement("ul");
      feedList.className = "feed-list";
      groupEl.appendChild(feedList);
      renderFeedIntoEl(feedList, group.feedUrl);
      return;
    }

    // handle tabbed groups
    if (group.type !== "tabbed" || !Array.isArray(group.tabs)) return;
    const idx = group.activeTabIndex || 0;
    const activeTab = group.tabs[idx] || group.tabs[0];
    if (!activeTab || !activeTab.feedUrl) return;

    if (!groupEl.querySelector(".feed-refresh-btn")) {
      const actionsEl = groupEl.querySelector(".group-actions");
      if (actionsEl) {
        const refreshBtn = document.createElement("button");
        refreshBtn.type = "button";
        refreshBtn.textContent = "↻";
        refreshBtn.className = "feed-refresh-btn";
        refreshBtn.title = "Refresh feed";
        refreshBtn.addEventListener("click", function() {
          group.tabs.forEach(function(tab) {
            if (tab.feedUrl) delete feedCache[tab.feedUrl];
          });
          refreshBtn.textContent = "...";
          refreshBtn.disabled = true;
          appendFeeds(true);
          setTimeout(function() {
            refreshBtn.textContent = "↻";
            refreshBtn.disabled = false;
          }, 2000);
        });
        actionsEl.insertBefore(refreshBtn, actionsEl.firstChild);
      }
    }

    if (forceRefresh && activeTab.feedUrl) delete feedCache[activeTab.feedUrl];

    const existing = groupEl.querySelector(".feed-list");
    if (existing) existing.remove();
    const feedList = document.createElement("ul");
    feedList.className = "feed-list";
    groupEl.appendChild(feedList);
    renderFeedIntoEl(feedList, activeTab.feedUrl);
  });
}


function renderGroupsWithFeeds() {
  renderGroups();
  appendFeeds();
}

const feedObserver = new MutationObserver(function() {
  appendFeeds();
});

feedObserver.observe(document.getElementById("groupsContainer"), {
  childList: true,
  subtree: false
});

function loadDefaultState() {
  state = {
    pages: [
      {
        id: "home",
        name: "Home",
        groups: [
          {
            id: "shortcuts",
            title: "Shortcuts",
            type: "simple",
            links: [{ id: "ex1", label: "Example", url: "https://example.com" }]
          }
        ]
      },
           {
        id: "news",
        name: "News",
        groups: [
          {
            id: "news_abc",
            title: "ABC News",
            type: "feed",
            feedUrl: "https://www.abc.net.au/news/feed/51120/rss.xml",
            siteUrl: "https://www.abc.net.au/news",
            links: []
          },
          {
            id: "news_guardian",
            title: "Guardian AU",
            type: "feed",
            feedUrl: "https://www.theguardian.com/australia-news/rss",
            siteUrl: "https://www.theguardian.com/au",
            links: []
          },
          {
            id: "news_sbs",
            title: "SBS News",
            type: "feed",
            feedUrl: "https://www.sbs.com.au/news/feed",
            siteUrl: "https://www.sbs.com.au/news",
            links: []
          },
          {
            id: "news_ia",
            title: "Independent AU",
            type: "feed",
            feedUrl: "http://feeds.feedburner.com/IndependentAustralia",
            siteUrl: "https://independentaustralia.net",
            links: []
          },
          {
            id: "news_crikey",
            title: "Crikey",
            type: "feed",
            feedUrl: "https://feeds.feedburner.com/com/rCTl",
            siteUrl: "https://www.crikey.com.au",
            links: []
          },
          {
            id: "news_convo",
            title: "The Conversation",
            type: "feed",
            feedUrl: "https://theconversation.com/au/articles.atom",
            siteUrl: "https://theconversation.com/au",
            links: []
          },
          {
            id: "news_mwest",
            title: "Michael West",
            type: "feed",
            feedUrl: "https://michaelwest.com.au/feed",
            siteUrl: "https://michaelwest.com.au",
            links: []
          },
          {
            id: "news_cbt",
            title: "Canberra Times",
            type: "feed",
            feedUrl: "https://www.canberratimes.com.au/rss.xml",
            siteUrl: "https://www.canberratimes.com.au",
            links: []
          }
        ]
      },

      
      {
        id: "sport",
        name: "Sport",
        groups: [
          {
            id: "sport_abcsport",
            title: "ABC Sport",
            type: "feed",
            feedUrl: "https://www.abc.net.au/news/feed/7077144/rss.xml",
            siteUrl: "https://www.abc.net.au/sport",
            links: []
          },
          {
            id: "sport_nrl",
            title: "NRL",
            type: "feed",
            feedUrl: "https://www.zerotackle.com/feed/",
            siteUrl: "https://www.zerotackle.com",
            links: []
          },
          {
            id: "sport_afl",
            title: "AFL",
            type: "feed",
            feedUrl: "https://www.zerohanger.com/feed/",
            siteUrl: "https://www.zerohanger.com",
            links: []
          },
          {
            id: "sport_epl",
            title: "EPL",
            type: "feed",
            feedUrl: "https://feeds.bbci.co.uk/sport/football/premier-league/rss.xml",
            siteUrl: "https://www.premierleague.com",
            links: []
          },
          {
            id: "sport_cricket",
            title: "Cricket",
            type: "feed",
            feedUrl: "https://www.espncricinfo.com/rss/content/story/feeds/0.xml",
            siteUrl: "https://www.espncricinfo.com",
            links: []
          },
          {
            id: "sport_sportnews",
            title: "Sport News AU",
            type: "feed",
            feedUrl: "https://sportsnews.com.au/feed",
            siteUrl: "https://sportsnews.com.au",
            links: []
          }
        ]
      },

      {
        id: "finance",
        name: "Finance",
        groups: [
          {
            id: "finance_abcbiz",
            title: "ABC Business",
            type: "feed",
            feedUrl: "https://www.abc.net.au/news/feed/2942460/rss.xml",
            siteUrl: "https://www.abc.net.au/news/business",
            links: []
          },
          {
            id: "finance_afndaily",
            title: "AU Finance News",
            type: "feed",
            feedUrl: "https://afndaily.com.au/feed",
            siteUrl: "https://afndaily.com.au",
            links: []
          },
          {
            id: "finance_bizinsider",
            title: "Business Insider",
            type: "feed",
            feedUrl: "https://www.businessinsider.com.au/feed",
            siteUrl: "https://www.businessinsider.com.au",
            links: []
          },
          {
            id: "finance_fool",
            title: "Motley Fool AU",
            type: "feed",
            feedUrl: "https://www.fool.com.au/feed",
            siteUrl: "https://www.fool.com.au",
            links: []
          },
          {
            id: "finance_rask",
            title: "Rask Media",
            type: "feed",
            feedUrl: "https://raskmedia.com.au/feed",
            siteUrl: "https://raskmedia.com.au",
            links: []
          },
          {
            id: "finance_moneymag",
            title: "Money Magazine",
            type: "feed",
            feedUrl: "https://www.moneymag.com.au/feed",
            siteUrl: "https://www.moneymag.com.au",
            links: []
          },
            {
            id: "finance_savings",
            title: "Savings.com.au",
            type: "feed",
            feedUrl: "https://www.savings.com.au/feed",
            siteUrl: "https://www.savings.com.au",
            links: []
          },

          {
            id: "finance_guardian_biz",
            title: "Guardian Business",
            type: "feed",
            feedUrl: "https://www.theguardian.com/australia-news/business/rss",
            siteUrl: "https://www.theguardian.com/au/business",
            links: []
          }
        ]
      }

    ],
    currentPageId: "home"
  };
}

const raw = localStorage.getItem(STORAGE_KEY);
if (raw) {
  try { state = JSON.parse(raw); }
  catch (e) { console.error("Failed to parse stored data", e); loadDefaultState(); }
} else {
  loadDefaultState();
}

renderPageSelect();
renderGroupsWithFeeds();
