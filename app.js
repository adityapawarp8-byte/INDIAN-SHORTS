// Indian Shorts — Responsive Companion Website (Firebase Auth + Cloud Firestore)
// Mirrors the exact Firestore collections & named database used by the Android app.
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getFirestore,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const supabase = createClient(
  "https://syrnjeuwpsgrwvovuwoo.supabase.co",
  "sb_publishable_G2lvQ38BJvwXjGP7UI29gw_IVSJg4lu",
  {
    accessToken: async () => {
      const user = auth.currentUser;
      return user ? await user.getIdToken() : "";
    }
  }
);

const LANGUAGES = [
  {
    accessToken: async () => {
      const user = auth.currentUser;
      return user ? await user.getIdToken() : "";
    }
  }
);
  { code: "en", native: "English", english: "English", rtl: false },
  { code: "hi", native: "हिन्दी", english: "Hindi", rtl: false },
  { code: "bn", native: "বাংলা", english: "Bengali", rtl: false },
  { code: "te", native: "తెలుగు", english: "Telugu", rtl: false },
  { code: "mr", native: "मराठी", english: "Marathi", rtl: false },
  { code: "ta", native: "தமிழ்", english: "Tamil", rtl: false },
  { code: "ur", native: "اردو", english: "Urdu", rtl: true },
  { code: "gu", native: "ગુજરાતી", english: "Gujarati", rtl: false },
  { code: "kn", native: "ಕನ್ನಡ", english: "Kannada", rtl: false },
  { code: "ml", native: "മലയാളം", english: "Malayalam", rtl: false },
  { code: "or", native: "ଓଡ଼ିଆ", english: "Odia", rtl: false },
  { code: "pa", native: "ਪੰਜਾਬੀ", english: "Punjabi", rtl: false },
  { code: "as", native: "অসমীয়া", english: "Assamese", rtl: false },
  { code: "mai", native: "मैथिली", english: "Maithili", rtl: false },
  { code: "sat", native: "ᱥᱟᱱᱛᱟᱲᱤ", english: "Santali", rtl: false },
  { code: "ks", native: "کٲشُر", english: "Kashmiri", rtl: true },
  { code: "ne", native: "नेपाली", english: "Nepali", rtl: false },
  { code: "sd", native: "سنڌي", english: "Sindhi", rtl: true },
  { code: "kok", native: "कोंकणी", english: "Konkani", rtl: false },
  { code: "doi", native: "डोगरी", english: "Dogri", rtl: false },
  { code: "mni", native: "মৈতৈলোন্", english: "Manipuri", rtl: false },
  { code: "brx", native: "बर'", english: "Bodo", rtl: false },
  { code: "sa", native: "संस्कृतम्", english: "Sanskrit", rtl: false }
];

const TRENDING_TAGS = ["#dance", "#cricket", "#comedy", "#music", "#food", "#travel", "#fitness", "#art"];
const QUICK_EMOJIS = ["❤️", "🙌", "🔥", "👏", "😍", "🇮🇳", "😂", "✨"];
const PREFS_KEY = "indian_shorts_web_prefs_v1";

const defaultPrefs = {
  language: "en",
  notificationsPaused: false,
  autoPlayShorts: true,
  defaultMuted: true,
  loopShorts: true,
  highContrastCaptions: false,
  showLikeCounts: true,
  commentsAudience: "EVERYONE",
  savedIds: [],
  archivedIds: [],
  pinnedIds: [],
  blockedIds: [],
  recentSearches: [],
  likedComments: [],
  profileNote: "",
  personalizedAds: true,
  adFrequency: 5,
  adCampaigns: [],
  verificationDraft: null,
  feedbackHistory: []
};

function loadPrefs() {
  try {
    return { ...defaultPrefs, ...JSON.parse(localStorage.getItem(PREFS_KEY) || "{}") };
  } catch {
    return { ...defaultPrefs };
  }
}

function savePrefs() {
  localStorage.setItem(PREFS_KEY, JSON.stringify(state.prefs));
}

const state = {
  prefs: loadPrefs(),
  user: null,
  myProfile: null,
  profiles: [],
  videos: [],
  likedIds: new Set(),
  followingIds: new Set(),
  activeTab: "feed",
  activeFeedTab: "forYou",
  activeProfileTab: "posts",
  viewedUid: null,
  searchQuery: "",
  searchLang: "all",
  muted: true,
  commentsVideoId: null,
  comments: [],
  unsubs: [],
  commentsUnsub: null,
  deferredInstallPrompt: null,
  feedbackRating: 5,
  expandedFaq: -1
};

const el = (id) => document.getElementById(id);

function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function clear(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
}

function langByCode(code) {
  return LANGUAGES.find((l) => l.code === code) || LANGUAGES[0];
}

function formatCount(n) {
  const num = Number(n) || 0;
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return String(num);
}

function showToast(msg) {
  const node = el("toast");
  node.textContent = msg;
  node.classList.remove("hidden");
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => node.classList.add("hidden"), 2600);
}

function applyLanguage(code) {
  state.prefs.language = code;
  savePrefs();
  const meta = langByCode(code);
  document.documentElement.lang = meta.code;
  document.documentElement.dir = meta.rtl ? "rtl" : "ltr";
  ["lang-label-auth", "lang-label-side", "lang-label-feed"].forEach((id) => {
    const target = el(id);
    if (target) target.textContent = meta.native;
  });
}

function safeHttps(url) {
  return typeof url === "string" && url.startsWith("https://") ? url : "";
}

function buildKeywords(text) {
  return [...new Set(
    String(text || "")
      .toLowerCase()
      .replace(/[^a-z0-9\u0900-\u0dff_# ]/g, " ")
      .split(/\s+/)
      .map((w) => w.replace(/^#/, "").trim())
      .filter((w) => w.length >= 2)
  )].slice(0, 20);
}

function populateLanguageSelects() {
  ["ob-language", "up-language"].forEach((id) => {
    const sel = el(id);
    clear(sel);
    LANGUAGES.forEach((l) => {
      const opt = make("option", "", `${l.native} (${l.english})`);
      opt.value = l.code;
      sel.appendChild(opt);
    });
    sel.value = state.prefs.language;
  });
}

// --- Firebase Setup Check ---
const rawConfig = window.INDIAN_SHORTS_FIREBASE_CONFIG;
const isConfigured = Boolean(
  rawConfig &&
  rawConfig.apiKey &&
  !String(rawConfig.apiKey).startsWith("REPLACE_") &&
  rawConfig.appId &&
  !String(rawConfig.appId).startsWith("REPLACE_")
);

let auth = null;
let db = null;

if (isConfigured) {
  const app = initializeApp(rawConfig);
  auth = getAuth(app);
  db = rawConfig.databaseId ? getFirestore(app, rawConfig.databaseId) : getFirestore(app);
} else {
  el("config-banner").classList.remove("hidden");
}

function cleanupListeners() {
  state.unsubs.forEach((u) => {
    try { u(); } catch { /* noop */ }
  });
  state.unsubs = [];
  if (state.commentsUnsub) {
    try { state.commentsUnsub(); } catch { /* noop */ }
    state.commentsUnsub = null;
  }
}

function showScreen(mode) {
  el("auth-screen").classList.toggle("hidden", mode !== "auth");
  el("onboarding-screen").classList.toggle("hidden", mode !== "onboarding");
  el("app-shell").classList.toggle("hidden", mode !== "app");
}

function switchTab(tab) {
  state.activeTab = tab;
  if (tab === "profile" && !state.viewedUid) {
    state.viewedUid = state.user?.uid || null;
  }
  document.querySelectorAll(".tab-view").forEach((v) => v.classList.remove("active"));
  const target = el(`tab-${tab}`);
  if (target) target.classList.add("active");
  document.querySelectorAll("[data-tab]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === tab);
  });
  renderAll();
}

function makeAvatar(url, name, lg = false) {
  const safe = safeHttps(url);
  if (safe) {
    const img = make("img", `avatar${lg ? " lg" : ""}`);
    img.src = safe;
    img.alt = `${name || "Creator"} avatar`;
    return img;
  }
  const initial = (name || "I").trim().charAt(0).toUpperCase() || "I";
  return make("div", `avatar${lg ? " lg" : ""}`, initial);
}

function makeVerifiedBadge(lg = false) {
  const badge = make("span", `verified-badge${lg ? " lg" : ""}`, "✓");
  badge.title = "Verified creator";
  badge.setAttribute("aria-label", "Verified creator");
  return badge;
}

function searchByHashtag(tag) {
  const clean = String(tag || "").trim();
  if (!clean) return;
  state.searchQuery = clean;
  const input = el("search-input");
  if (input) input.value = clean;
  recordSearch(clean);
  switchTab("search");
}

function renderCaptionWithHashtags(captionText) {
  const p = make("p", "caption-text");
  const text = String(captionText || "");
  const regex = /#[A-Za-z0-9_\u0900-\u0DFF]+/g;
  let lastIndex = 0;
  let match;
  const tags = [];
  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      p.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
    }
    const tag = match[0];
    if (!tags.includes(tag)) tags.push(tag);
    const btn = make("button", "caption-hashtag", tag);
    btn.type = "button";
    btn.onclick = () => searchByHashtag(tag);
    p.appendChild(btn);
    lastIndex = match.index + tag.length;
  }
  if (lastIndex < text.length) {
    p.appendChild(document.createTextNode(text.slice(lastIndex)));
  }
  return { node: p, tags: tags.slice(0, 5) };
}

async function installPwa() {
  if (state.deferredInstallPrompt) {
    try {
      state.deferredInstallPrompt.prompt();
      const choice = await state.deferredInstallPrompt.userChoice;
      if (choice?.outcome === "accepted") {
        showToast("Installing Indian Shorts web app...");
      }
      state.deferredInstallPrompt = null;
      return;
    } catch { /* fall through */ }
  }
  showToast("To install: open browser menu (⋮) and tap 'Add to Home screen' or 'Install app'.");
}

function downloadAndroidApp() {
  const url = safeHttps(rawConfig?.apkDownloadUrl);
  if (url) {
    window.open(url, "_blank", "noopener,noreferrer");
  } else {
    showToast("APK link not configured yet. Host your signed APK and set apkDownloadUrl in website/firebase-config.js.");
  }
}

// --- Firestore Subscriptions ---
function startDataListeners(uid) {
  cleanupListeners();

  state.unsubs.push(onSnapshot(doc(db, "users", uid), (snap) => {
    if (snap.exists()) {
      state.myProfile = { id: snap.id, ...snap.data() };
      showScreen("app");
      renderAll();
    } else {
      state.myProfile = null;
      el("ob-display-name").value = state.user?.displayName || "";
      populateLanguageSelects();
      showScreen("onboarding");
    }
  }, (err) => {
    el("auth-error").textContent = err.message;
    el("auth-error").classList.remove("hidden");
  }));

  const profilesQ = query(collection(db, "users"), where("profileScope", "==", "PUBLIC"), limit(60));
  state.unsubs.push(onSnapshot(profilesQ, (snap) => {
    state.profiles = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.followersCount || 0) - (a.followersCount || 0));
    renderAll();
  }));

  const videosQ = query(collection(db, "videos"), where("visibility", "==", "PUBLIC"), limit(60));
  state.unsubs.push(onSnapshot(videosQ, (snap) => {
    state.videos = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
    renderAll();
  }));

  const likesQ = query(collection(db, "likes"), where("uid", "==", uid));
  state.unsubs.push(onSnapshot(likesQ, (snap) => {
    state.likedIds = new Set(snap.docs.map((d) => d.data().videoId).filter(Boolean));
    renderAll();
  }));

  const followsQ = query(collection(db, "follows"), where("followerUid", "==", uid));
  state.unsubs.push(onSnapshot(followsQ, (snap) => {
    state.followingIds = new Set(snap.docs.map((d) => d.data().targetUid).filter(Boolean));
    renderAll();
  }));
}

// --- Rendering ---
function renderAll() {
  if (!state.myProfile) return;
  if (state.activeTab === "feed") renderFeed();
  if (state.activeTab === "search") renderSearch();
  if (state.activeTab === "activity") renderActivity();
  if (state.activeTab === "profile") renderProfile();
  if (state.activeTab === "settings") renderSettings();
}

let feedObserver = null;
function renderFeed() {
  const scroller = el("feed-scroller");
  clear(scroller);
  if (feedObserver) {
    feedObserver.disconnect();
    feedObserver = null;
  }

  const list = state.videos.filter((v) => {
    if (state.prefs.blockedIds.includes(v.uid)) return false;
    if (state.prefs.archivedIds.includes(v.id)) return false;
    if (state.activeFeedTab === "following" && !state.followingIds.has(v.uid)) return false;
    return true;
  });

  if (list.length === 0) {
    const empty = make("div", "reel-slide");
    const box = make("div", "card-form");
    box.append(
      make("h3", "", "No shorts yet"),
      make("p", "muted", state.activeFeedTab === "following"
        ? "Follow creators to see their reels here."
        : "Be the first to share a short reel in any Indian language!")
    );
    const btn = make("button", "primary-btn", "Create reel");
    btn.type = "button";
    btn.onclick = () => switchTab("upload");
    box.appendChild(btn);
    empty.appendChild(box);
    scroller.appendChild(empty);
    return;
  }

  feedObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      const video = entry.target.querySelector("video");
      if (!video) return;
      if (entry.isIntersecting && state.prefs.autoPlayShorts) {
        video.muted = state.muted;
        video.play().catch(() => { /* autoplay gated */ });
      } else {
        video.pause();
      }
    });
  }, { root: scroller, threshold: 0.6 });

  list.forEach((video, idx) => {
    const slide = make("article", "reel-slide");
    slide.dataset.videoId = video.id;
    const wrap = make("div", "reel-video-wrap");

    const src = safeHttps(video.videoUri);
    if (src) {
      const vidEl = make("video");
      vidEl.src = src;
      vidEl.playsInline = true;
      vidEl.loop = state.prefs.loopShorts;
      vidEl.muted = state.muted;
      if (safeHttps(video.thumbnailUrl)) vidEl.poster = video.thumbnailUrl;
      vidEl.onclick = () => {
        if (vidEl.paused) vidEl.play().catch(() => {});
        else vidEl.pause();
      };
      vidEl.ondblclick = () => {
        if (!state.likedIds.has(video.id)) toggleLike(video.id);
      };
      wrap.appendChild(vidEl);
    } else {
      const fallback = make("div", "reel-slide");
      fallback.appendChild(make("p", "muted", "Local-device video — playable on the creator's Android device."));
      wrap.appendChild(fallback);
    }

    wrap.appendChild(make("div", "reel-scrim"));

    const isLiked = state.likedIds.has(video.id);
    const isSaved = state.prefs.savedIds.includes(video.id);
    const isFollowing = state.followingIds.has(video.uid);

    const actions = make("div", "reel-actions");
    const likeBtn = make("button", `reel-action-btn${isLiked ? " liked" : ""}`);
    likeBtn.type = "button";
    likeBtn.append(
      make("span", "reel-action-circle", isLiked ? "♥" : "♡"),
      make("span", "", state.prefs.showLikeCounts ? formatCount(video.likesCount) : "Like")
    );
    likeBtn.onclick = () => toggleLike(video.id);

    const commentBtn = make("button", "reel-action-btn");
    commentBtn.type = "button";
    commentBtn.append(make("span", "reel-action-circle", "💬"), make("span", "", "Comment"));
    commentBtn.onclick = () => openComments(video.id);

    const saveBtn = make("button", `reel-action-btn${isSaved ? " saved" : ""}`);
    saveBtn.type = "button";
    saveBtn.append(make("span", "reel-action-circle", isSaved ? "★" : "☆"), make("span", "", isSaved ? "Saved" : "Save"));
    saveBtn.onclick = () => toggleSaved(video.id);

    const shareBtn = make("button", "reel-action-btn");
    shareBtn.type = "button";
    shareBtn.append(make("span", "reel-action-circle", "➤"), make("span", "", "Share"));
    shareBtn.onclick = () => shareVideo(video);

    actions.append(likeBtn, commentBtn, saveBtn, shareBtn);
    wrap.appendChild(actions);

    const meta = make("div", "reel-meta");
    const authorRow = make("div", "reel-author-row");
    const av = makeAvatar(video.authorAvatar, video.authorName);
    av.style.cursor = "pointer";
    av.onclick = () => { state.viewedUid = video.uid; switchTab("profile"); };
    const handle = make("span", "handle-text", `@${video.authorUsername}`);
    handle.style.cursor = "pointer";
    handle.onclick = () => { state.viewedUid = video.uid; switchTab("profile"); };
    const authorProfile = state.profiles.find((u) => u.uid === video.uid);
    authorRow.append(av, handle);
    if (authorProfile?.isVerified) authorRow.appendChild(makeVerifiedBadge(false));

    if (video.uid !== state.user?.uid) {
      const fBtn = make("button", `follow-pill${isFollowing ? " following" : ""}`, isFollowing ? "Following" : "Follow");
      fBtn.type = "button";
      fBtn.onclick = () => toggleFollow(video.uid);
      authorRow.appendChild(fBtn);
    }

    const { node: cap, tags } = renderCaptionWithHashtags(video.caption);
    const badges = make("div", "badge-row");
    badges.appendChild(make("span", "badge", langByCode(video.language).native));
    badges.appendChild(make("span", "badge subtle", video.storageType === "CLOUD_URL" ? "Cloud URL" : "Local Device"));

    meta.append(authorRow, cap);
    if (tags.length > 0) {
      const tagRow = make("div", "hashtag-row");
      tags.forEach((tag) => {
        const pill = make("button", "hashtag-pill", tag);
        pill.type = "button";
        pill.onclick = () => searchByHashtag(tag);
        tagRow.appendChild(pill);
      });
      meta.appendChild(tagRow);
    }
    meta.appendChild(badges);
    wrap.appendChild(meta);
    slide.appendChild(wrap);
    scroller.appendChild(slide);
    feedObserver.observe(slide);

    // Clearly labeled Sponsored Ad Slot every adFrequency reels
    const freq = Math.max(3, Number(state.prefs.adFrequency) || 5);
    const drafts = state.prefs.adCampaigns || [];
    if ((idx + 1) % freq === 0 || (drafts.length > 0 && idx === list.length - 1)) {
      const adSlide = make("article", "reel-slide");
      const adCard = make("div", "card-form");
      adCard.style.width = "min(390px, calc(100% - 32px))";
      adCard.style.borderColor = "rgba(255, 153, 51, 0.5)";
      const draft = drafts[0] || null;
      adCard.append(
        make("span", "badge", draft ? "Sponsored • Draft Preview" : "Ad • Sponsored"),
        make("h3", "", draft ? draft.headline : "Promote your brand on Indian Shorts"),
        make("p", "muted", draft
          ? `Objective: ${draft.objective} • Draft Budget: ₹${draft.budgetInr}`
          : "Reach creators in 22 Indian languages — or view ad-free Subscription plans.")
      );
      const subBtn = make("button", "primary-btn full", "Subscriptions & Ad Center");
      subBtn.type = "button";
      subBtn.onclick = () => switchTab("settings");
      adCard.appendChild(subBtn);
      adSlide.appendChild(adCard);
      scroller.appendChild(adSlide);
    }
  });
}

function renderSearch() {
  const tagsRow = el("trending-tags");
  clear(tagsRow);
  TRENDING_TAGS.forEach((tag) => {
    const active = state.searchQuery.trim().toLowerCase() === tag;
    const chip = make("button", `chip${active ? " active" : ""}`, tag);
    chip.type = "button";
    chip.onclick = () => {
      state.searchQuery = active ? "" : tag;
      el("search-input").value = state.searchQuery;
      recordSearch(state.searchQuery);
      renderSearch();
    };
    tagsRow.appendChild(chip);
  });

  const langRow = el("lang-filter-row");
  clear(langRow);
  const allChip = make("button", `chip${state.searchLang === "all" ? " active" : ""}`, "All languages");
  allChip.type = "button";
  allChip.onclick = () => { state.searchLang = "all"; renderSearch(); };
  langRow.appendChild(allChip);
  LANGUAGES.forEach((l) => {
    const c = make("button", `chip${state.searchLang === l.code ? " active" : ""}`, l.native);
    c.type = "button";
    c.onclick = () => { state.searchLang = l.code; renderSearch(); };
    langRow.appendChild(c);
  });

  const recentBlock = el("recent-searches-block");
  const recentRow = el("recent-searches-row");
  clear(recentRow);
  if (!state.searchQuery && state.prefs.recentSearches.length > 0) {
    recentBlock.classList.remove("hidden");
    state.prefs.recentSearches.forEach((q) => {
      const c = make("button", "chip", q);
      c.type = "button";
      c.onclick = () => {
        state.searchQuery = q;
        el("search-input").value = q;
        renderSearch();
      };
      recentRow.appendChild(c);
    });
  } else {
    recentBlock.classList.add("hidden");
  }

  const q = state.searchQuery.trim().toLowerCase().replace(/^[@#]/, "");
  const creators = state.profiles.filter((u) => {
    if (state.prefs.blockedIds.includes(u.uid)) return false;
    const matchLang = state.searchLang === "all" || u.language === state.searchLang;
    const matchQ = !q || (u.usernameLower || "").includes(q) || (u.displayName || "").toLowerCase().includes(q);
    return matchLang && matchQ;
  });

  const cList = el("search-creators-list");
  clear(cList);
  creators.slice(0, 8).forEach((u) => {
    const row = make("div", "creator-row");
    row.appendChild(makeAvatar(u.avatarUrl, u.displayName));
    const info = make("div", "grow");
    const nameLine = make("div", "inline-name");
    nameLine.appendChild(make("span", "handle-text ellipsis", u.displayName));
    if (u.isVerified) nameLine.appendChild(makeVerifiedBadge(false));
    info.append(
      nameLine,
      make("div", "muted small ellipsis", `@${u.username} • ${formatCount(u.followersCount)} followers`)
    );
    info.style.cursor = "pointer";
    info.onclick = () => { state.viewedUid = u.uid; switchTab("profile"); };
    row.appendChild(info);
    if (u.uid !== state.user?.uid) {
      const following = state.followingIds.has(u.uid);
      const btn = make("button", following ? "ghost-btn" : "primary-btn sm", following ? "Following" : "Follow");
      btn.type = "button";
      btn.onclick = () => toggleFollow(u.uid);
      row.appendChild(btn);
    }
    cList.appendChild(row);
  });

  const vids = state.videos.filter((v) => {
    if (state.prefs.blockedIds.includes(v.uid) || state.prefs.archivedIds.includes(v.id)) return false;
    const matchLang = state.searchLang === "all" || v.language === state.searchLang;
    const matchQ = !q ||
      (v.caption || "").toLowerCase().includes(q) ||
      (v.authorUsername || "").toLowerCase().includes(q) ||
      (v.keywords || []).some((k) => k.includes(q));
    return matchLang && matchQ;
  });

  const grid = el("search-videos-grid");
  clear(grid);
  vids.forEach((v) => grid.appendChild(makeGridTile(v)));
}

function makeGridTile(video) {
  const tile = make("button", "grid-tile");
  tile.type = "button";
  if (safeHttps(video.thumbnailUrl)) {
    const img = make("img");
    img.src = video.thumbnailUrl;
    img.alt = video.caption;
    tile.appendChild(img);
  }
  const overlay = make("div", "grid-tile-overlay");
  overlay.append(
    make("span", "", langByCode(video.language).native),
    make("span", "", state.prefs.showLikeCounts ? `♥ ${formatCount(video.likesCount)}` : "▶ Reel")
  );
  tile.appendChild(overlay);
  tile.onclick = () => {
    switchTab("feed");
    setTimeout(() => {
      const target = document.querySelector(`[data-video-id="${CSS.escape(video.id)}"]`);
      target?.scrollIntoView({ behavior: "smooth" });
    }, 60);
  };
  return tile;
}

function renderActivity() {
  const container = el("activity-list");
  clear(container);

  if (state.prefs.notificationsPaused) {
    const banner = make("div", "info-note", "Notifications are paused. Open Settings to resume.");
    container.appendChild(banner);
  }

  const mine = state.videos.filter((v) => v.uid === state.user?.uid);
  if (mine.length > 0) {
    container.appendChild(make("h3", "sub-heading", "Your reels"));
    mine.slice(0, 5).forEach((v) => {
      const row = make("div", "activity-row");
      const info = make("div", "grow");
      info.append(
        make("div", "handle-text ellipsis", `${formatCount(v.likesCount)} likes on your reel`),
        make("div", "muted small ellipsis", v.caption)
      );
      row.appendChild(info);
      row.onclick = () => switchTab("feed");
      container.appendChild(row);
    });
  }

  const suggested = state.profiles.filter((u) => u.uid !== state.user?.uid && !state.followingIds.has(u.uid)).slice(0, 6);
  if (suggested.length > 0) {
    container.appendChild(make("h3", "sub-heading", "Suggested for you"));
    suggested.forEach((u) => {
      const row = make("div", "creator-row");
      row.appendChild(makeAvatar(u.avatarUrl, u.displayName));
      const info = make("div", "grow");
      const nameLine = make("div", "inline-name");
      nameLine.appendChild(make("span", "handle-text ellipsis", u.displayName));
      if (u.isVerified) nameLine.appendChild(makeVerifiedBadge(false));
      info.append(
        nameLine,
        make("div", "muted small ellipsis", `@${u.username}`)
      );
      row.appendChild(info);
      const btn = make("button", "primary-btn sm", "Follow");
      btn.type = "button";
      btn.onclick = () => toggleFollow(u.uid);
      row.appendChild(btn);
      container.appendChild(row);
    });
  }
}

function renderProfile() {
  const targetUid = state.viewedUid || state.user?.uid;
  const isOwn = targetUid === state.user?.uid;
  const profile = isOwn ? state.myProfile : state.profiles.find((u) => u.uid === targetUid);
  const head = el("profile-header");
  clear(head);
  if (!profile) {
    head.appendChild(make("p", "muted", "Loading profile..."));
    return;
  }

  const top = make("div", "row-between");
  const handleHead = make("div", "inline-name");
  handleHead.appendChild(make("h2", "page-title", `@${profile.username}`));
  if (profile.isVerified) handleHead.appendChild(makeVerifiedBadge(true));
  top.appendChild(handleHead);
  if (isOwn) {
    const gear = make("button", "icon-circle-btn", "☰");
    gear.type = "button";
    gear.ariaLabel = "Settings";
    gear.onclick = () => switchTab("settings");
    top.appendChild(gear);
  }
  head.appendChild(top);

  const row = make("div", "profile-head");
  row.appendChild(makeAvatar(profile.avatarUrl, profile.displayName, true));
  const stats = make("div", "stats-row");
  const myActiveVideos = state.videos.filter((v) => v.uid === profile.uid && !state.prefs.archivedIds.includes(v.id));
  [
    [myActiveVideos.length, "posts"],
    [profile.followersCount || 0, "followers"],
    [profile.followingCount || 0, "following"]
  ].forEach(([num, label]) => {
    const s = make("div");
    s.append(make("span", "stat-num", formatCount(num)), make("span", "stat-label", label));
    stats.appendChild(s);
  });
  row.appendChild(stats);
  head.appendChild(row);

  const displayRow = make("div", "inline-name");
  displayRow.appendChild(make("span", "handle-text", profile.displayName));
  if (profile.isVerified) displayRow.appendChild(makeVerifiedBadge(false));
  head.append(
    displayRow,
    make("p", "muted", profile.bio || "")
  );

  if (isOwn) {
    const actions = make("div", "row-between");
    const edit = make("button", "ghost-btn grow", "Edit profile & Settings");
    edit.type = "button";
    edit.onclick = () => switchTab("settings");
    const share = make("button", "ghost-btn grow", "Share profile");
    share.type = "button";
    share.onclick = () => shareText("Share Profile", `Check out @${profile.username} on Indian Shorts!`);
    actions.append(edit, share);
    head.appendChild(actions);
  } else {
    const following = state.followingIds.has(profile.uid);
    const fBtn = make("button", following ? "ghost-btn full" : "primary-btn full", following ? "Following" : "Follow");
    fBtn.type = "button";
    fBtn.onclick = () => toggleFollow(profile.uid);
    head.appendChild(fBtn);
  }

  document.querySelectorAll(".p-tab").forEach((t) => {
    t.classList.toggle("active", t.dataset.ptab === state.activeProfileTab);
  });

  const grid = el("profile-grid");
  clear(grid);
  let items = myActiveVideos;
  if (isOwn && state.activeProfileTab === "saved") {
    items = state.videos.filter((v) => state.prefs.savedIds.includes(v.id));
  } else if (isOwn && state.activeProfileTab === "liked") {
    items = state.videos.filter((v) => state.likedIds.has(v.id));
  } else if (isOwn && state.activeProfileTab === "archived") {
    items = state.videos.filter((v) => v.uid === profile.uid && state.prefs.archivedIds.includes(v.id));
  }
  items.forEach((v) => grid.appendChild(makeGridTile(v)));
}

function renderSettings() {
  const q = (el("settings-search").value || "").trim().toLowerCase();
  const container = el("settings-content");
  clear(container);

  const toggles = [
    ["autoPlayShorts", "Auto-play reels", "Automatically play videos while scrolling"],
    ["loopShorts", "Loop reels", "Replay reels when they finish"],
    ["showLikeCounts", "Show like counts", "Show total likes on reels and Explore grid"],
    ["notificationsPaused", "Pause all notifications", "Mute activity alerts"],
    ["highContrastCaptions", "High-contrast captions", "Stronger backdrop behind reel captions"]
  ].filter(([, title, desc]) => !q || title.toLowerCase().includes(q) || desc.toLowerCase().includes(q));

  if (toggles.length > 0) {
    const card = make("div", "settings-card");
    toggles.forEach(([key, title, desc]) => {
      const row = make("div", "settings-row");
      const text = make("div", "grow");
      text.append(make("div", "handle-text", title), make("div", "muted small", desc));
      const input = make("input", "toggle-input");
      input.type = "checkbox";
      input.checked = Boolean(state.prefs[key]);
      input.onchange = () => {
        state.prefs[key] = input.checked;
        savePrefs();
        showToast("Preference saved");
      };
      row.append(text, input);
      card.appendChild(row);
    });
    container.appendChild(card);
  }

  const accCard = make("div", "settings-card");
  const langRow = make("div", "settings-row");
  const langText = make("div", "grow");
  langText.append(
    make("div", "handle-text", "App language"),
    make("div", "muted small", `${langByCode(state.prefs.language).native} • All 22 Indian languages`)
  );
  const langBtn = make("button", "ghost-btn", "Change");
  langBtn.type = "button";
  langBtn.onclick = openLanguageModal;
  langRow.append(langText, langBtn);
  accCard.appendChild(langRow);

  const logoutRow = make("div", "settings-row");
  const logText = make("div", "grow");
  logText.append(make("div", "handle-text", state.user?.email || "Account"), make("div", "muted small", "Signed in with Google"));
  const outBtn = make("button", "ghost-btn", "Log out");
  outBtn.type = "button";
  outBtn.onclick = async () => {
    cleanupListeners();
    if (auth) await signOut(auth);
  };
  logoutRow.append(logText, outBtn);
  accCard.appendChild(logoutRow);
  container.appendChild(accCard);

  // Subscriptions & Plus Plans (honest billing readiness)
  if (!q || "subscriptions plus pro plans billing ads".includes(q) || q.includes("sub") || q.includes("ad")) {
    const subCard = make("div", "settings-card");
    subCard.append(
      make("h3", "", "Subscriptions & Plus"),
      make("p", "muted small", "Free (₹0) • Plus (₹99/mo, ad-free) • Creator Pro (₹249/mo) • Yearly (₹999/yr). Live checkout activates once Google Play Billing / payment gateway is connected.")
    );
    const adRow = make("div", "settings-row");
    const adText = make("div", "grow");
    adText.append(
      make("div", "handle-text", "Personalized ads"),
      make("div", "muted small", `Sponsored slot every ${state.prefs.adFrequency} reels`)
    );
    const adToggle = make("input", "toggle-input");
    adToggle.type = "checkbox";
    adToggle.checked = Boolean(state.prefs.personalizedAds);
    adToggle.onchange = () => {
      state.prefs.personalizedAds = adToggle.checked;
      savePrefs();
      showToast("Ad preference saved");
    };
    adRow.append(adText, adToggle);
    subCard.appendChild(adRow);
    const draftBtn = make("button", "ghost-btn", "Create Draft Ad Campaign");
    draftBtn.type = "button";
    draftBtn.onclick = () => {
      const headline = window.prompt("Ad headline (draft preview only, no charge):", "Promote your brand on Indian Shorts");
      if (!headline || headline.trim().length < 3) return;
      state.prefs.adCampaigns = [
        { id: String(Date.now()), headline: headline.trim().slice(0, 80), objective: "VIEWS", budgetInr: 99 },
        ...(state.prefs.adCampaigns || [])
      ].slice(0, 10);
      savePrefs();
      showToast("Draft ad saved — preview enabled in Feed");
      renderSettings();
    };
    subCard.appendChild(draftBtn);
    container.appendChild(subCard);
  }

  // Verification & Blue Tick (honest draft request — no fake auto-verification)
  if (!q || "verification blue tick verified badge creator".includes(q) || q.includes("tick") || q.includes("verif")) {
    const vCard = make("div", "settings-card");
    const vHead = make("div", "row-between");
    const vTitle = make("div", "inline-name");
    vTitle.append(make("h3", "", "Verification & Blue Tick"), makeVerifiedBadge(false));
    vHead.appendChild(vTitle);
    const isVerified = Boolean(state.myProfile?.isVerified);
    const draft = state.prefs.verificationDraft;
    vHead.appendChild(make("span", `status-pill${isVerified ? " ok" : ""}`, isVerified ? "Verified" : draft ? "Draft Saved" : "Not Requested"));
    vCard.appendChild(vHead);
    vCard.appendChild(make("p", "muted small", "Blue Tick badges are granted only after manual authenticity review. Save your draft application here while verification review is configured."));

    const myPostsCount = state.videos.filter((v) => v.uid === state.user?.uid).length;
    const checks = [
      ["Unique @username set", Boolean(state.myProfile?.username)],
      ["Profile avatar added", Boolean(state.myProfile?.avatarUrl)],
      ["Creator bio completed", Boolean((state.myProfile?.bio || "").trim())],
      [`At least 3 published reels (${myPostsCount}/3)`, myPostsCount >= 3]
    ];
    const checkList = make("div", "check-list");
    checks.forEach(([label, met]) => {
      const item = make("div", `check-item${met ? " met" : ""}`);
      item.append(make("span", "check-dot", met ? "✓" : "•"), make("span", "", label));
      checkList.appendChild(item);
    });
    vCard.appendChild(checkList);

    if (!isVerified) {
      const catField = make("label", "field");
      catField.appendChild(make("span", "", "Creator category"));
      const catSelect = make("select");
      ["Creator / Influencer", "Music & Dance", "Comedy & Entertainment", "Sports", "News & Education", "Business / Brand"].forEach((c) => {
        const o = make("option", "", c);
        o.value = c;
        catSelect.appendChild(o);
      });
      if (draft?.category) catSelect.value = draft.category;
      catField.appendChild(catSelect);

      const linkField = make("label", "field");
      linkField.appendChild(make("span", "", "Portfolio / Press Link (optional HTTPS)"));
      const linkInput = make("input");
      linkInput.type = "url";
      linkInput.placeholder = "https://example.com/your-portfolio";
      linkInput.value = draft?.link || "";
      linkField.appendChild(linkInput);

      vCard.append(catField, linkField);

      const vBtns = make("div", "btn-row");
      const saveDraft = make("button", "primary-btn sm", draft ? "Update Draft Request" : "Save Verification Draft");
      saveDraft.type = "button";
      saveDraft.onclick = () => {
        const linkVal = linkInput.value.trim();
        if (linkVal && !safeHttps(linkVal)) {
          showToast("Portfolio link must start with https://");
          return;
        }
        state.prefs.verificationDraft = {
          category: catSelect.value,
          link: linkVal,
          status: "DRAFT_PENDING_REVIEW",
          updatedAt: new Date().toLocaleString()
        };
        savePrefs();
        showToast("Verification draft saved (pending review)");
        renderSettings();
      };
      vBtns.appendChild(saveDraft);
      if (draft) {
        const withdraw = make("button", "ghost-btn sm", "Withdraw Draft");
        withdraw.type = "button";
        withdraw.onclick = () => {
          state.prefs.verificationDraft = null;
          savePrefs();
          showToast("Verification draft removed");
          renderSettings();
        };
        vBtns.appendChild(withdraw);
      }
      vCard.appendChild(vBtns);
    }
    container.appendChild(vCard);
  }

  // Help & Feedback
  if (!q || "help feedback support bug report faq guidelines".includes(q) || q.includes("help") || q.includes("feed")) {
    const hCard = make("div", "settings-card");
    hCard.append(
      make("h3", "", "Help & Feedback"),
      make("p", "muted small", "Rate your experience, save feedback notes locally, or send us an email with your device details.")
    );

    const starRow = make("div", "star-row");
    for (let i = 1; i <= 5; i++) {
      const s = make("button", `star-btn${i <= state.feedbackRating ? " active" : ""}`, "★");
      s.type = "button";
      s.setAttribute("aria-label", `Rate ${i} out of 5 stars`);
      s.onclick = () => {
        state.feedbackRating = i;
        renderSettings();
      };
      starRow.appendChild(s);
    }
    hCard.appendChild(starRow);

    const fCat = make("label", "field");
    fCat.appendChild(make("span", "", "Category"));
    const fCatSelect = make("select");
    ["Feature Request", "Bug Report", "Video Playback", "Account & Login", "Blue Tick / Verification", "Other"].forEach((c) => {
      const o = make("option", "", c);
      o.value = c;
      fCatSelect.appendChild(o);
    });
    fCat.appendChild(fCatSelect);

    const fMsg = make("label", "field");
    fMsg.appendChild(make("span", "", "Your message"));
    const fTextarea = make("textarea");
    fTextarea.rows = 3;
    fTextarea.maxLength = 400;
    fTextarea.placeholder = "Describe your idea or issue...";
    fMsg.appendChild(fTextarea);

    hCard.append(fCat, fMsg);

    const hBtns = make("div", "btn-row");
    const saveNoteBtn = make("button", "primary-btn sm", "Save Feedback Note");
    saveNoteBtn.type = "button";
    saveNoteBtn.onclick = () => {
      const msg = fTextarea.value.trim();
      if (msg.length < 4) {
        showToast("Please write at least a short message.");
        return;
      }
      state.prefs.feedbackHistory = [
        { id: String(Date.now()), rating: state.feedbackRating, category: fCatSelect.value, message: msg, createdAt: new Date().toLocaleDateString() },
        ...(state.prefs.feedbackHistory || [])
      ].slice(0, 15);
      savePrefs();
      fTextarea.value = "";
      showToast("Feedback note saved");
      renderSettings();
    };
    const emailBtn = make("button", "ghost-btn sm", "Email Support");
    emailBtn.type = "button";
    emailBtn.onclick = () => {
      const subject = encodeURIComponent(`Indian Shorts Feedback — ${fCatSelect.value} (${state.feedbackRating}/5)`);
      const body = encodeURIComponent(fTextarea.value.trim() || "Hi Indian Shorts team,");
      window.location.href = `mailto:support@indianshorts.app?subject=${subject}&body=${body}`;
    };
    hBtns.append(saveNoteBtn, emailBtn);
    hCard.appendChild(hBtns);

    if ((state.prefs.feedbackHistory || []).length > 0) {
      hCard.appendChild(make("div", "sub-heading", `Saved notes (${state.prefs.feedbackHistory.length})`));
      state.prefs.feedbackHistory.slice(0, 3).forEach((entry) => {
        const line = make("p", "muted small", `${"★".repeat(entry.rating)} • ${entry.category} (${entry.createdAt}): ${entry.message}`);
        line.style.margin = "2px 0";
        hCard.appendChild(line);
      });
    }

    const faqs = [
      ["How do I get the Blue Tick badge?", "Complete your profile (username, avatar, bio, 3+ reels) and save a Verification draft. Real Blue Ticks appear once approved in backend review."],
      ["How do hashtags work?", "Add #hashtags in your reel caption when uploading. Tap any hashtag pill on a reel to discover matching shorts in Explore."],
      ["Does the website sync with the Android app?", "Yes, when website/firebase-config.js is configured with the same Firebase project and database ID, profiles, reels, likes, comments, and follows sync live."]
    ];
    faqs.forEach(([qText, aText], idx) => {
      const item = make("div", "faq-item");
      const btn = make("button", "faq-btn");
      btn.type = "button";
      btn.append(make("span", "", qText), make("span", "", state.expandedFaq === idx ? "−" : "+"));
      btn.onclick = () => {
        state.expandedFaq = state.expandedFaq === idx ? -1 : idx;
        renderSettings();
      };
      item.appendChild(btn);
      if (state.expandedFaq === idx) {
        item.appendChild(make("p", "faq-answer", aText));
      }
      hCard.appendChild(item);
    });
    container.appendChild(hCard);
  }

  // Get the App (PWA Install + Android APK Download)
  if (!q || "download app android apk install pwa website".includes(q)) {
    const dCard = make("div", "settings-card");
    dCard.append(
      make("h3", "", "Get Indian Shorts App"),
      make("p", "muted small", "Install this website on your home screen as a PWA, or download the Android APK when apkDownloadUrl is configured in firebase-config.js.")
    );
    const dRow = make("div", "btn-row");
    const pwaBtn = make("button", "primary-btn sm", "Install Web App (PWA)");
    pwaBtn.type = "button";
    pwaBtn.onclick = installPwa;
    const apkBtn = make("button", "ghost-btn sm", "Download Android APK");
    apkBtn.type = "button";
    apkBtn.onclick = downloadAndroidApp;
    dRow.append(pwaBtn, apkBtn);
    dCard.appendChild(dRow);
    container.appendChild(dCard);
  }
}

// --- Firestore Mutations ---
async function toggleLike(videoId) {
  if (!db || !state.user) return;
  const uid = state.user.uid;
  const already = state.likedIds.has(videoId);
  const batch = writeBatch(db);
  const likeRef = doc(db, "likes", `${videoId}_${uid}`);
  const videoRef = doc(db, "videos", videoId);
  if (already) {
    batch.delete(likeRef);
    batch.update(videoRef, { likesCount: increment(-1), updatedAt: serverTimestamp() });
  } else {
    batch.set(likeRef, { videoId, uid, createdAt: serverTimestamp() });
    batch.update(videoRef, { likesCount: increment(1), updatedAt: serverTimestamp() });
  }
  try {
    await batch.commit();
  } catch (e) {
    showToast(e.message || "Could not update like");
  }
}

async function toggleFollow(targetUid) {
  if (!db || !state.user || targetUid === state.user.uid) return;
  const uid = state.user.uid;
  const already = state.followingIds.has(targetUid);
  const batch = writeBatch(db);
  const followRef = doc(db, "follows", `${uid}_${targetUid}`);
  const targetRef = doc(db, "users", targetUid);
  const myRef = doc(db, "users", uid);
  if (already) {
    batch.delete(followRef);
    batch.update(targetRef, { followersCount: increment(-1), updatedAt: serverTimestamp() });
    batch.update(myRef, { followingCount: increment(-1), lastFollowTarget: targetUid, updatedAt: serverTimestamp() });
  } else {
    batch.set(followRef, { followerUid: uid, targetUid, createdAt: serverTimestamp() });
    batch.update(targetRef, { followersCount: increment(1), updatedAt: serverTimestamp() });
    batch.update(myRef, { followingCount: increment(1), lastFollowTarget: targetUid, updatedAt: serverTimestamp() });
  }
  try {
    await batch.commit();
  } catch (e) {
    showToast(e.message || "Could not update follow");
  }
}

function toggleSaved(videoId) {
  const idx = state.prefs.savedIds.indexOf(videoId);
  if (idx >= 0) {
    state.prefs.savedIds.splice(idx, 1);
    showToast("Removed from Saved");
  } else {
    state.prefs.savedIds.push(videoId);
    showToast("Saved reel");
  }
  savePrefs();
  renderAll();
}

function recordSearch(q) {
  const clean = (q || "").trim();
  if (clean.length < 2) return;
  state.prefs.recentSearches = [clean, ...state.prefs.recentSearches.filter((x) => x !== clean)].slice(0, 12);
  savePrefs();
}

async function shareText(title, text) {
  if (navigator.share) {
    try {
      await navigator.share({ title, text });
      return;
    } catch { /* fallback to clipboard */ }
  }
  try {
    await navigator.clipboard.writeText(text);
    showToast("Copied to clipboard");
  } catch {
    showToast("Unable to share automatically");
  }
}

function shareVideo(video) {
  const link = safeHttps(video.videoUri);
  shareText("Share Short", `${video.caption}\n— @${video.authorUsername} on Indian Shorts${link ? `\n${link}` : ""}`);
}

function openComments(videoId) {
  state.commentsVideoId = videoId;
  el("comments-modal").classList.remove("hidden");
  if (state.commentsUnsub) state.commentsUnsub();
  const q = collection(db, "videos", videoId, "comments");
  state.commentsUnsub = onSnapshot(q, (snap) => {
    state.comments = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
    renderComments();
  });
}

function renderComments() {
  el("comments-title").textContent = `Comments (${state.comments.length})`;
  const list = el("comments-list");
  clear(list);
  if (state.comments.length === 0) {
    list.appendChild(make("p", "muted", "No comments yet. Start the conversation!"));
    return;
  }
  state.comments.forEach((c) => {
    const row = make("div", "creator-row");
    row.appendChild(makeAvatar(c.authorAvatar, c.authorName));
    const body = make("div", "grow");
    body.append(make("div", "handle-text small", `@${c.authorUsername}`), make("div", "", c.text));
    row.appendChild(body);
    if (c.uid === state.user?.uid) {
      const del = make("button", "link-btn", "Delete");
      del.type = "button";
      del.onclick = () => deleteDoc(doc(db, "videos", state.commentsVideoId, "comments", c.id));
      row.appendChild(del);
    }
    list.appendChild(row);
  });
}

function openLanguageModal() {
  const list = el("language-list");
  clear(list);
  LANGUAGES.forEach((l) => {
    const btn = make("button", "lang-option");
    btn.type = "button";
    const info = make("div");
    info.append(make("div", "handle-text", l.native), make("div", "muted small", `${l.english}${l.rtl ? " • RTL" : ""}`));
    btn.append(info, make("span", "", l.code === state.prefs.language ? "✓" : ""));
    btn.onclick = async () => {
      applyLanguage(l.code);
      el("language-modal").classList.add("hidden");
      if (db && state.user && state.myProfile) {
        await updateDoc(doc(db, "users", state.user.uid), { language: l.code, updatedAt: serverTimestamp() }).catch(() => {});
      }
      renderAll();
    };
    list.appendChild(btn);
  });
  el("language-modal").classList.remove("hidden");
}

// --- Event Bindings ---
applyLanguage(state.prefs.language);
populateLanguageSelects();

const emojiStrip = el("emoji-strip");
QUICK_EMOJIS.forEach((em) => {
  const b = make("button", "chip", em);
  b.type = "button";
  b.onclick = () => { el("comment-input").value = `${el("comment-input").value}${em}`.slice(0, 300); };
  emojiStrip.appendChild(b);
});

const uploadTags = el("upload-hashtags");
["#India", "#Reels", "#Dance", "#Comedy", "#Cricket", "#Music", "#Desi", "#Travel"].forEach((t) => {
  const b = make("button", "chip", t);
  b.type = "button";
  b.onclick = () => {
    const box = el("up-caption");
    box.value = `${box.value.trim()} ${t} `.trimStart().slice(0, 300);
  };
  uploadTags.appendChild(b);
});

["lang-trigger-auth", "lang-trigger-side", "lang-trigger-feed"].forEach((id) => {
  el(id)?.addEventListener("click", openLanguageModal);
});
el("language-close").addEventListener("click", () => el("language-modal").classList.add("hidden"));
el("comments-close").addEventListener("click", () => {
  el("comments-modal").classList.add("hidden");
  if (state.commentsUnsub) { state.commentsUnsub(); state.commentsUnsub = null; }
});
el("activity-settings-btn").addEventListener("click", () => switchTab("settings"));
el("mute-btn").addEventListener("click", () => {
  state.muted = !state.muted;
  el("mute-btn").textContent = state.muted ? "🔇" : "🔊";
  document.querySelectorAll("#feed-scroller video").forEach((v) => { v.muted = state.muted; });
});
el("search-input").addEventListener("input", (e) => {
  state.searchQuery = e.target.value;
  renderSearch();
});
el("clear-recent-btn").addEventListener("click", () => {
  state.prefs.recentSearches = [];
  savePrefs();
  renderSearch();
});
el("settings-search").addEventListener("input", renderSettings);
el("pwa-install-btn")?.addEventListener("click", installPwa);
el("apk-download-btn")?.addEventListener("click", downloadAndroidApp);

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  state.deferredInstallPrompt = e;
});

document.querySelectorAll("[data-tab]").forEach((btn) => {
  btn.addEventListener("click", () => {
    if (btn.dataset.tab === "profile") state.viewedUid = state.user?.uid || null;
    switchTab(btn.dataset.tab);
  });
});
document.querySelectorAll("[data-feed]").forEach((btn) => {
  btn.addEventListener("click", () => {
    state.activeFeedTab = btn.dataset.feed;
    document.querySelectorAll("[data-feed]").forEach((b) => b.classList.toggle("active", b === btn));
    renderFeed();
  });
});
document.querySelectorAll(".p-tab").forEach((btn) => {
  btn.addEventListener("click", () => {
    state.activeProfileTab = btn.dataset.ptab;
    renderProfile();
  });
});

el("google-signin-btn").addEventListener("click", async () => {
  el("auth-error").classList.add("hidden");
  if (!auth) {
    el("auth-error").textContent = "Add website/firebase-config.js with your Firebase Web App keys to sign in.";
    el("auth-error").classList.remove("hidden");
    return;
  }
  try {
    await signInWithPopup(auth, new GoogleAuthProvider());
  } catch (err) {
    el("auth-error").textContent = err.message || "Google sign-in failed.";
    el("auth-error").classList.remove("hidden");
  }
});

el("ob-signout-btn").addEventListener("click", async () => {
  cleanupListeners();
  if (auth) await signOut(auth);
});

el("onboarding-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  el("ob-error").classList.add("hidden");
  const uid = state.user?.uid;
  const displayName = el("ob-display-name").value.trim().slice(0, 50);
  const username = el("ob-username").value.trim().toLowerCase().replace(/^@/, "");
  const bio = el("ob-bio").value.trim().slice(0, 160);
  const language = el("ob-language").value || "en";
  if (!/^[a-z0-9_.]{3,24}$/.test(username)) {
    el("ob-error").textContent = "Username must be 3-24 chars: lowercase letters, digits, _ or .";
    el("ob-error").classList.remove("hidden");
    return;
  }
  try {
    const existing = await getDoc(doc(db, "usernames", username));
    if (existing.exists()) throw new Error(`Username @${username} is already taken.`);
    const batch = writeBatch(db);
    batch.set(doc(db, "usernames", username), { uid, createdAt: serverTimestamp() });
    batch.set(doc(db, "users", uid), {
      uid, displayName, username, usernameLower: username, bio,
      avatarUrl: state.user?.photoURL || "",
      language, profileScope: "PUBLIC",
      followersCount: 0, followingCount: 0, videosCount: 0,
      createdAt: serverTimestamp(), updatedAt: serverTimestamp()
    });
    batch.set(doc(db, "users", uid, "private", "account"), {
      uid, email: state.user?.email || "", updatedAt: serverTimestamp()
    });
    await batch.commit();
    applyLanguage(language);
  } catch (err) {
    el("ob-error").textContent = err.message || "Could not create profile.";
    el("ob-error").classList.remove("hidden");
  }
});
el("upload-form").addEventListener("submit", async (e) => {
  e.preventDefault();

  if (!db || !state.myProfile || !auth.currentUser) return;

  const videoFile = el("up-video-file").files[0];
  const thumbnailUrl = safeHttps(el("up-thumb-url").value.trim());
  const caption = el("up-caption").value.trim().slice(0, 300);
  const language = el("up-language").value || "en";

  if (!videoFile) {
    showToast("Please select a video");
    return;
  }

  try {
    showToast("Uploading video...");

    const safeName = videoFile.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const filePath = `${state.user.uid}/${Date.now()}-${safeName}`;

    const { error: uploadError } = await supabase.storage
      .from("shorts-videos")
      .upload(filePath, videoFile, {
        contentType: videoFile.type,
        upsert: false
      });

    if (uploadError) throw uploadError;

    const { data: publicData } = supabase.storage
      .from("shorts-videos")
      .getPublicUrl(filePath);

    const videoUri = publicData.publicUrl;

    const vidRef = doc(collection(db, "videos"));
    const batch = writeBatch(db);

    batch.set(vidRef, {
      uid: state.user.uid,
      authorUsername: state.myProfile.username,
      authorName: state.myProfile.displayName,
      authorAvatar: state.myProfile.avatarUrl || "",
      caption,
      language,
      keywords: buildKeywords(`${caption} ${state.myProfile.username} ${state.myProfile.displayName}`),
      videoUri,
      thumbnailUrl,
      storageType: "SUPABASE",
      visibility: "PUBLIC",
      durationSec: 0,
      likesCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    batch.update(doc(db, "users", state.user.uid), {
      videosCount: increment(1),
      updatedAt: serverTimestamp()
    });

    await batch.commit();

    e.target.reset();
    showToast("Reel published!");
    switchTab("feed");

  } catch (err) {
    showToast(err.message || "Upload failed");
  }
});
  e.preventDefault();
  if (!db || !state.myProfile) return;
  const videoUri = safeHttps(el("up-video-url").value.trim());
  const thumbnailUrl = safeHttps(el("up-thumb-url").value.trim());
  const caption = el("up-caption").value.trim().slice(0, 300);
  const language = el("up-language").value || "en";
  if (!videoUri) {
    showToast("Video URL must start with https://");
    return;
  }
  try {
    const vidRef = doc(collection(db, "videos"));
    const batch = writeBatch(db);
    batch.set(vidRef, {
      uid: state.user.uid,
      authorUsername: state.myProfile.username,
      authorName: state.myProfile.displayName,
      authorAvatar: state.myProfile.avatarUrl || "",
      caption,
      language,
      keywords: buildKeywords(`${caption} ${state.myProfile.username} ${state.myProfile.displayName}`),
      videoUri,
      thumbnailUrl,
      storageType: "CLOUD_URL",
      visibility: "PUBLIC",
      durationSec: 0,
      likesCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    batch.update(doc(db, "users", state.user.uid), { videosCount: increment(1), updatedAt: serverTimestamp() });
    await batch.commit();
    e.target.reset();
    showToast("Reel published!");
    switchTab("feed");
  } catch (err) {
    showToast(err.message || "Publish failed");
  }
});

el("comment-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const text = el("comment-input").value.trim().slice(0, 300);
  if (!text || !state.commentsVideoId || !state.myProfile) return;
  try {
    const ref = doc(collection(db, "videos", state.commentsVideoId, "comments"));
    await setDoc(ref, {
      videoId: state.commentsVideoId,
      uid: state.user.uid,
      authorUsername: state.myProfile.username,
      authorName: state.myProfile.displayName,
      authorAvatar: state.myProfile.avatarUrl || "",
      text,
      createdAt: serverTimestamp()
    });
    el("comment-input").value = "";
  } catch (err) {
    showToast(err.message || "Failed to post comment");
  }
});

if (auth) {
  onAuthStateChanged(auth, (user) => {
    state.user = user;
    if (user) {
      startDataListeners(user.uid);
    } else {
      cleanupListeners();
      state.myProfile = null;
      showScreen("auth");
    }
  });
} else {
  showScreen("auth");
}
