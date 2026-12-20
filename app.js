const SUPABASE_URL = "https://vwxkpvbzzmsmgsrminjy.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_EcDkOxyF-JtsaFs0APbWsw_t7WaCd9n";

const isSupabaseConfigured =
  SUPABASE_URL !== "SUPABASE_URL_BURAYA" &&
  SUPABASE_ANON_KEY !== "SUPABASE_ANON_KEY_BURAYA";

const supabaseClient =
  isSupabaseConfigured && window.supabase?.createClient
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    : null;

const DEMO_RECIPES = [
  {
    id: "demo-1",
    title: "Fırında Baharatlı Tavuk ve Patates",
    category: "Ana Yemek",
    prep_time: 15,
    cook_time: 40,
    servings: 4,
    is_public: true,
    image_url: "https://images.unsplash.com/photo-1598515214211-89d3c73ae83b?auto=format&fit=crop&w=800&q=80",
    ingredients: "Tavuk but\nPatates\nZeytinyağı\nKekik, kırmızı biber",
    instructions: "Malzemeleri baharat ve yağ ile harmanlayıp 200 derecede pişirin."
  },
  {
    id: "demo-2",
    title: "Süzme Mercimek Çorbası",
    category: "Çorba",
    prep_time: 10,
    cook_time: 30,
    servings: 6,
    is_public: true,
    image_url: "https://images.unsplash.com/photo-1547592166-23ac45744acd?auto=format&fit=crop&w=800&q=80",
    ingredients: "Kırmızı mercimek\nHavuç\nSoğan\nTereyağı, nane",
    instructions: "Sebzeleri ve mercimeği haşlayıp blenderdan geçirin, üzerine sos gezdirin."
  },
  {
    id: "demo-3",
    title: "Yulaflı ve Muzlu Fit Pancake",
    category: "Kahvaltı",
    prep_time: 5,
    cook_time: 10,
    servings: 2,
    is_public: true,
    image_url: "https://images.unsplash.com/photo-1528207776546-365bb710ee93?auto=format&fit=crop&w=800&q=80",
    ingredients: "Yulaf ezmesi\nMuz\nYumurta\nSüt",
    instructions: "Tüm malzemeleri karıştırıp yapışmaz tavada arkalı önlü pişirin."
  }
];

const FALLBACK_IMG = "https://images.unsplash.com/photo-1495521821757-a1efb6729352?auto=format&fit=crop&w=800&q=80";

let editingRecipeId = null;
let currentUser = null;
let authMode = "login";
let activeFilter = "all";
let activeCategory = "Tümü";
let allRecipes = [...DEMO_RECIPES];
let favoriteIds = new Set();
let currentDetailIngredients = "";

const recipesGrid = document.getElementById("recipesGrid");
const recipeCount = document.getElementById("recipeCount");
const sectionTitle = document.getElementById("sectionTitle");
const searchInput = document.getElementById("searchInput");

const themeToggleBtn = document.getElementById("themeToggleBtn");
const openAuthBtn = document.getElementById("openAuthBtn");
const openAddRecipeBtn = document.getElementById("openAddRecipeBtn");
const userMenu = document.getElementById("userMenu");
const userEmailLabel = document.getElementById("userEmailLabel");
const userAvatar = document.getElementById("userAvatar");
const openProfileBtn = document.getElementById("openProfileBtn");
const logoutBtn = document.getElementById("logoutBtn");
const myRecipesBtn = document.getElementById("myRecipesBtn");
const favoritesBtn = document.getElementById("favoritesBtn");

const authModal = document.getElementById("authModal");
const authForm = document.getElementById("authForm");
const tabLogin = document.getElementById("tabLogin");
const tabRegister = document.getElementById("tabRegister");
const authSubmitBtn = document.getElementById("authSubmitBtn");
const authMessage = document.getElementById("authMessage");
const googleLoginBtn = document.getElementById("googleLoginBtn");

const recipeModal = document.getElementById("recipeModal");
const recipeForm = document.getElementById("addRecipeForm");
const recipeMessage = document.getElementById("recipeMessage");

const profileModal = document.getElementById("profileModal");

init();

async function init() {
  initTheme();
  setupEvents();
  if (supabaseClient) {
    try {
      const { data } = await supabaseClient.auth.getSession();
      currentUser = data?.session?.user ?? null;
      updateAuthUI();

      supabaseClient.auth.onAuthStateChange((_event, session) => {
        currentUser = session?.user ?? null;
        updateAuthUI();
        loadRecipes();
      });
    } catch {
      currentUser = null;
    }
  }
  await loadRecipes();
}

function initTheme() {
  const saved = localStorage.getItem("tarifdefterim_theme");
  if (saved === "dark") {
    document.body.classList.add("dark-mode");
    if (themeToggleBtn) themeToggleBtn.textContent = "☀️";
  }
}

function showToast(text, type = "success") {
  const container = document.getElementById("toastContainer");
  if (!container) return;
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.textContent = text;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3000);
}

function showMessage(el, text, type = "error") {
  if (!el) return;
  el.textContent = text;
  el.className = `form-message ${type}`;
}

function getFieldValue(ids, fallback = "") {
  for (const id of ids) {
    const el = document.getElementById(id);
    if (el) return el.value;
  }
  return fallback;
}

function getFieldChecked(ids, fallback = false) {
  for (const id of ids) {
    const el = document.getElementById(id);
    if (el) return Boolean(el.checked);
  }
  return fallback;
}

function normalizeCategory(cat) {
  const c = (cat || "").toLowerCase();
  if (c.includes("çorba")) return "Çorba";
  if (c.includes("kahvalt")) return "Kahvaltı";
  if (c.includes("salata") || c.includes("meze")) return "Salata";
  if (c.includes("tatlı")) return "Tatlı";
  if (c.includes("sokak") || c.includes("pratik") || c.includes("hamur")) return "Pratik";
  return "Ana Yemek";
}

function normalizeIngredients(raw) {
  if (Array.isArray(raw)) return raw.map(String).filter(Boolean).join("\n");
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (trimmed.startsWith("[")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) return parsed.map(String).filter(Boolean).join("\n");
      } catch {}
    }
    return raw;
  }
  return "";
}

function normalizeRecipe(row, source = "recipes_100") {
  const prep = row.prep_time ?? row.prep_minutes ?? 0;
  const cook = row.cook_time ?? row.cook_minutes ?? 0;
  return {
    id: row.id ?? row.slug ?? `${source}-${Math.random().toString(36).slice(2, 8)}`,
    source,
    title: row.title || "İsimsiz Tarif",
    category: normalizeCategory(row.category),
    rawCategory: row.category || "Genel",
    prep_time: Number(prep) || 0,
    cook_time: Number(cook) || 0,
    servings: Number(row.servings) || 1,
    is_public: row.is_public !== false,
    image_url: row.image_url || FALLBACK_IMG,
    ingredients: normalizeIngredients(row.ingredients),
    instructions: row.instructions || "",
    user_id: row.user_id || null,
    created_at: row.created_at || null
  };
}

function setupEvents() {
  if (themeToggleBtn) {
    themeToggleBtn.addEventListener("click", () => {
      const isDark = document.body.classList.toggle("dark-mode");
      localStorage.setItem("tarifdefterim_theme", isDark ? "dark" : "light");
      themeToggleBtn.textContent = isDark ? "☀️" : "🌙";
    });
  }

  if (openProfileBtn && profileModal) {
    openProfileBtn.addEventListener("click", () => {
      updateProfileStats();
      profileModal.classList.remove("hidden");
    });
  }

  document.getElementById("profileGoMineBtn")?.addEventListener("click", () => {
    activeFilter = "mine";
    updateNavButtons();
    renderRecipes();
    profileModal?.classList.add("hidden");
  });

  document.getElementById("profileGoFavsBtn")?.addEventListener("click", () => {
    activeFilter = "favorites";
    updateNavButtons();
    renderRecipes();
    profileModal?.classList.add("hidden");
  });

  if (openAuthBtn && authModal) {
    openAuthBtn.addEventListener("click", () => {
      if (authMessage) {
        authMessage.textContent = "";
        authMessage.className = "form-message";
      }
      authModal.classList.remove("hidden");
    });
  }

  if (googleLoginBtn) {
    googleLoginBtn.addEventListener("click", async () => {
      if (!supabaseClient) {
        showMessage(authMessage, "Supabase bağlantısı bulunamadı.", "error");
        return;
      }
      const { error } = await supabaseClient.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: window.location.origin }
      });
      if (error) showMessage(authMessage, "Google girişi başlatılamadı: " + error.message, "error");
    });
  }

  if (logoutBtn) {
    logoutBtn.addEventListener("click", async () => {
      if (!supabaseClient) return;
      await supabaseClient.auth.signOut();
      activeFilter = "all";
      updateNavButtons();
      showToast("Çıkış yapıldı");
    });
  }

  document.querySelectorAll(".nav-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      if (!btn.dataset.filter) return;
      activeFilter = btn.dataset.filter;
      updateNavButtons();
      renderRecipes();
    });
  });

  if (openAddRecipeBtn && recipeModal) {
    openAddRecipeBtn.addEventListener("click", () => {
      if (!currentUser && supabaseClient) {
        authModal?.classList.remove("hidden");
        showMessage(authMessage, "Tarif eklemek için önce giriş yapmalısın.", "error");
        return;
      }
      editingRecipeId = null;
      if (recipeMessage) {
        recipeMessage.textContent = "";
        recipeMessage.className = "form-message";
      }
      const modalTitle = document.getElementById("recipeModalTitle");
      const submitBtn = document.getElementById("recipeSubmitBtn");
      if (modalTitle) modalTitle.textContent = "Yeni Tarif Ekle";
      if (submitBtn) submitBtn.textContent = "Tarifi Kaydet";
      recipeForm?.reset();
      const fileInput = document.getElementById("recipeImageFile");
      if (fileInput) fileInput.value = "";
      recipeModal.classList.remove("hidden");
    });
  }

  document.querySelectorAll("[data-close]").forEach(btn => {
    btn.addEventListener("click", () => {
      document.getElementById(btn.dataset.close)?.classList.add("hidden");
    });
  });

  document.querySelectorAll(".modal-overlay").forEach(overlay => {
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) overlay.classList.add("hidden");
    });
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      document.querySelectorAll(".modal-overlay").forEach(m => m.classList.add("hidden"));
    }
  });

  document.getElementById("copyIngredientsBtn")?.addEventListener("click", async () => {
    if (!currentDetailIngredients) return;
    try {
      await navigator.clipboard.writeText(currentDetailIngredients);
      showToast("Malzemeler kopyalandı ✓");
    } catch {
      showToast("Kopyalama başarısız oldu", "error");
    }
  });

  if (tabLogin && tabRegister) {
    tabLogin.addEventListener("click", () => {
      authMode = "login";
      tabLogin.classList.add("active");
      tabRegister.classList.remove("active");
      if (authSubmitBtn) authSubmitBtn.textContent = "Giriş Yap";
      if (authMessage) authMessage.textContent = "";
    });

    tabRegister.addEventListener("click", () => {
      authMode = "register";
      tabRegister.classList.add("active");
      tabLogin.classList.remove("active");
      if (authSubmitBtn) authSubmitBtn.textContent = "Kayıt Ol";
      if (authMessage) authMessage.textContent = "";
    });
  }

  if (authForm) {
    authForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!supabaseClient) {
        showMessage(authMessage, "Supabase bağlantısı bulunamadı.", "error");
        return;
      }
      const email = getFieldValue(["authEmail"]).trim();
      const password = getFieldValue(["authPassword"]).trim();
      if (authMode === "login") {
        const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
        if (error) showMessage(authMessage, "Giriş başarısız: " + error.message, "error");
        else {
          showToast("Giriş başarılı ✓");
          authModal?.classList.add("hidden");
        }
      } else {
        const { error } = await supabaseClient.auth.signUp({ email, password });
        if (error) showMessage(authMessage, "Kayıt başarısız: " + error.message, "error");
        else {
          showMessage(authMessage, "Kayıt başarılı! E-postanı kontrol et veya giriş yap.", "success");
          showToast("Kayıt oluşturuldu ✓");
        }
      }
    });
  }

  document.querySelectorAll(".pill").forEach(pill => {
    pill.addEventListener("click", () => {
      document.querySelectorAll(".pill").forEach(p => p.classList.remove("active"));
      pill.classList.add("active");
      activeCategory = pill.dataset.category || "Tümü";
      renderRecipes();
    });
  });

  searchInput?.addEventListener("input", renderRecipes);
  document.getElementById("searchBtn")?.addEventListener("click", renderRecipes);

  if (recipeForm) {
    recipeForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!supabaseClient || !currentUser) {
        showMessage(recipeMessage, "Tarif kaydetmek için giriş yapmış olmalısın.", "error");
        return;
      }

      let finalImageUrl = getFieldValue(["rImage"]).trim() || null;
      try {
        const uploadedUrl = await uploadRecipeImageIfSelected();
        if (uploadedUrl) finalImageUrl = uploadedUrl;
      } catch (err) {
        showMessage(recipeMessage, "Fotoğraf yüklenirken hata: " + err.message, "error");
        return;
      }

      const payload = {
        title: getFieldValue(["rTitle"]).trim(),
        category: getFieldValue(["rCategory"], "Ana Yemek"),
        prep_time: Number(getFieldValue(["rPrep"], 0)) || 0,
        cook_time: Number(getFieldValue(["rCook"], 0)) || 0,
        servings: Number(getFieldValue(["rServings"], 1)) || 1,
        image_url: finalImageUrl,
        ingredients: getFieldValue(["rIngredients"]).trim(),
        instructions: getFieldValue(["rInstructions"]).trim(),
        is_public: getFieldChecked(["rIsPublic"], true),
        user_id: currentUser.id
      };

      if (editingRecipeId) {
        const { data, error } = await supabaseClient
          .from("recipes")
          .update(payload)
          .eq("id", editingRecipeId)
          .eq("user_id", currentUser.id)
          .select()
          .single();

        if (error) {
          showMessage(recipeMessage, "Güncelleme hatası: " + error.message, "error");
          return;
        }
        const norm = normalizeRecipe(data, "recipes");
        allRecipes = allRecipes.map(item => String(item.id) === String(editingRecipeId) ? norm : item);
        editingRecipeId = null;
        showToast("Tarif güncellendi ✓");
      } else {
        const { data, error } = await supabaseClient
          .from("recipes")
          .insert([payload])
          .select()
          .single();

        if (error) {
          showMessage(recipeMessage, "Ekleme hatası: " + error.message, "error");
          return;
        }
        allRecipes.unshift(normalizeRecipe(data, "recipes"));
        showToast("Yeni tarif eklendi ✓");
      }

      recipeForm.reset();
      const fileInput = document.getElementById("recipeImageFile");
      if (fileInput) fileInput.value = "";
      recipeModal?.classList.add("hidden");
      renderRecipes();
    });
  }
}

async function uploadRecipeImageIfSelected() {
  const fileInput = document.getElementById("recipeImageFile");
  const file = fileInput?.files?.[0];
  if (!file) return null;

  const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
  const filePath = `${currentUser.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

  const { error: uploadError } = await supabaseClient
    .storage
    .from("recipe-images")
    .upload(filePath, file, { cacheControl: "3600", upsert: false });

  if (uploadError) throw uploadError;
  const { data } = supabaseClient.storage.from("recipe-images").getPublicUrl(filePath);
  return data.publicUrl;
}

function updateAuthUI() {
  if (currentUser) {
    const email = currentUser.email || "Hesabım";
    const initial = email.charAt(0).toUpperCase();
    if (openAuthBtn) openAuthBtn.style.display = "none";
    if (userMenu) userMenu.style.display = "flex";
    if (userEmailLabel) userEmailLabel.textContent = email;
    if (userAvatar) userAvatar.textContent = initial;
    if (openAddRecipeBtn) openAddRecipeBtn.style.display = "inline-block";
    if (myRecipesBtn) myRecipesBtn.style.display = "inline-block";
    if (favoritesBtn) favoritesBtn.style.display = "inline-block";
  } else {
    if (openAuthBtn) openAuthBtn.style.display = "inline-block";
    if (userMenu) userMenu.style.display = "none";
    if (openAddRecipeBtn) openAddRecipeBtn.style.display = "none";
    if (myRecipesBtn) myRecipesBtn.style.display = "none";
    if (favoritesBtn) favoritesBtn.style.display = "none";
  }
}

function updateProfileStats() {
  if (!currentUser) return;
  const email = currentUser.email || "Hesabım";
  const mine = allRecipes.filter(r => String(r.user_id) === String(currentUser.id));
  const pubCount = mine.filter(r => r.is_public !== false).length;

  document.getElementById("profileAvatarLarge").textContent = email.charAt(0).toUpperCase();
  document.getElementById("profileEmailText").textContent = email;
  document.getElementById("statMyRecipes").textContent = mine.length;
  document.getElementById("statPublicRecipes").textContent = pubCount;
  document.getElementById("statFavorites").textContent = favoriteIds.size;
}

function updateNavButtons() {
  document.querySelectorAll(".nav-btn").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.filter === activeFilter);
  });

  if (!sectionTitle) return;
  if (activeFilter === "all") sectionTitle.textContent = "Popüler ve Son Eklenen Tarifler";
  if (activeFilter === "mine") sectionTitle.textContent = "Kişisel Tarif Defterim";
  if (activeFilter === "favorites") sectionTitle.textContent = "Favori Tariflerim";
}

async function loadRecipes() {
  if (!supabaseClient) {
    allRecipes = [...DEMO_RECIPES];
    renderRecipes();
    return;
  }

  const [seedRes, userRes] = await Promise.allSettled([
    supabaseClient.from("recipes_100").select("*").order("id", { ascending: true }),
    supabaseClient.from("recipes").select("*").order("created_at", { ascending: false })
  ]);

  const merged = [];
  if (userRes.status === "fulfilled" && !userRes.value.error && Array.isArray(userRes.value.data)) {
    merged.push(...userRes.value.data.map(r => normalizeRecipe(r, "recipes")));
  }
  if (seedRes.status === "fulfilled" && !seedRes.value.error && Array.isArray(seedRes.value.data)) {
    merged.push(...seedRes.value.data.map(r => normalizeRecipe(r, "recipes_100")));
  }

  allRecipes = merged.length > 0 ? merged : [...DEMO_RECIPES];

  if (currentUser) {
    try {
      const { data: favs } = await supabaseClient
        .from("favorites")
        .select("recipe_id")
        .eq("user_id", currentUser.id);
      favoriteIds = new Set((favs || []).map(f => String(f.recipe_id)));
    } catch {
      favoriteIds.clear();
    }
  } else {
    favoriteIds.clear();
  }

  renderRecipes();
}

function getFilteredRecipes() {
  const query = (searchInput?.value || "").trim().toLowerCase();

  return (allRecipes || []).filter(r => {
    const isOwner = currentUser && String(r.user_id) === String(currentUser.id);
    const isFav = favoriteIds.has(String(r.id));

    if (activeFilter === "all") {
      if (r.is_public === false && !isOwner) return false;
    } else if (activeFilter === "mine") {
      if (!isOwner) return false;
    } else if (activeFilter === "favorites") {
      if (!isFav) return false;
    }

    if (activeCategory !== "Tümü" && r.category !== activeCategory) return false;

    if (query) {
      const inTitle = (r.title || "").toLowerCase().includes(query);
      const inCategory = (r.category || "").toLowerCase().includes(query);
      const inIngredients = (r.ingredients || "").toLowerCase().includes(query);
      if (!inTitle && !inCategory && !inIngredients) return false;
    }

    return true;
  });
}

function renderRecipes() {
  if (!recipesGrid) return;
  const list = getFilteredRecipes();

  if (recipeCount) recipeCount.textContent = `${list.length} tarif`;

  if (!list.length) {
    recipesGrid.innerHTML = `<p class="empty-state">Gösterilecek tarif bulunamadı.</p>`;
    return;
  }

  recipesGrid.innerHTML = list.map(r => {
    const img = r.image_url || FALLBACK_IMG;
    const totalTime = (Number(r.prep_time) || 0) + (Number(r.cook_time) || 0);
    const isFav = favoriteIds.has(String(r.id));
    const isOwner = currentUser && String(r.user_id) === String(currentUser.id);

    return `
      <article class="recipe-card" onclick="openRecipeDetail('${String(r.id).replace(/'/g, "")}')">
        <div class="recipe-img-wrap">
          <img src="${img}" alt="${r.title}" loading="lazy" onerror="this.onerror=null;this.src='${FALLBACK_IMG}';" />
          ${!r.is_public ? `<span class="badge-visibility">Özel</span>` : ""}
          <button type="button" class="fav-btn" onclick="event.stopPropagation(); toggleFavorite('${String(r.id).replace(/'/g, "")}')" title="Favoriye ekle">
            ${isFav ? "❤️" : "🤍"}
          </button>
        </div>
        <div class="recipe-body">
          <span class="recipe-cat">${r.category || "Genel"}</span>
          <h3 class="recipe-title">${r.title}</h3>
          <div class="recipe-meta">
            <span>⏱ ${totalTime} dk</span>
            <span>🍽 ${r.servings || 1} kişilik</span>
          </div>
          ${isOwner ? `
            <div class="recipe-actions" onclick="event.stopPropagation()">
              <button type="button" class="btn-card-action" onclick="startEditRecipe('${String(r.id).replace(/'/g, "")}')">Düzenle</button>
              <button type="button" class="btn-card-action btn-card-delete" onclick="deleteRecipe('${String(r.id).replace(/'/g, "")}')">Sil</button>
            </div>
          ` : ""}
        </div>
      </article>
    `;
  }).join("");
}

window.openRecipeDetail = function (recipeId) {
  const recipe = allRecipes.find(item => String(item.id) === String(recipeId));
  if (!recipe) return;

  const detailModal = document.getElementById("recipeDetailModal");
  if (!detailModal) return;

  const totalTime = (Number(recipe.prep_time) || 0) + (Number(recipe.cook_time) || 0);
  currentDetailIngredients = recipe.ingredients || "";

  const detailImg = document.getElementById("detailImage");
  detailImg.onerror = () => { detailImg.onerror = null; detailImg.src = FALLBACK_IMG; };
  detailImg.src = recipe.image_url || FALLBACK_IMG;

  document.getElementById("detailCategory").textContent = recipe.category || "Genel";
  document.getElementById("detailVisibility").textContent = recipe.is_public === false ? "Özel Tarif" : "Herkese Açık";
  document.getElementById("detailTitle").textContent = recipe.title;
  document.getElementById("detailMeta").innerHTML = `
    <span>⏱ Hazırlık: ${recipe.prep_time || 0} dk</span>
    <span>🔥 Pişirme: ${recipe.cook_time || 0} dk</span>
    <span>⏳ Toplam: ${totalTime} dk</span>
    <span>🍽 ${recipe.servings || 1} kişilik</span>
  `;

  const listEl = document.getElementById("detailIngredientsList");
  const lines = currentDetailIngredients.split("\n").map(l => l.trim()).filter(Boolean);
  listEl.innerHTML = lines.map(item => `<li>${item}</li>`).join("");

  document.getElementById("detailInstructions").textContent = recipe.instructions || "";
  detailModal.classList.remove("hidden");
};

window.toggleFavorite = async function (recipeId) {
  if (!currentUser || !supabaseClient) {
    showToast("Favori eklemek için giriş yapmalısın", "error");
    return;
  }
  const key = String(recipeId);
  const exists = favoriteIds.has(key);
  if (exists) {
    favoriteIds.delete(key);
    await supabaseClient.from("favorites").delete().eq("user_id", currentUser.id).eq("recipe_id", recipeId);
    showToast("Favorilerden çıkarıldı");
  } else {
    favoriteIds.add(key);
    await supabaseClient.from("favorites").insert([{ user_id: currentUser.id, recipe_id: recipeId }]);
    showToast("Favorilere eklendi ✓");
  }
  renderRecipes();
};

window.deleteRecipe = async function (recipeId) {
  if (!currentUser || !supabaseClient) return;
  const { error } = await supabaseClient.from("recipes").delete().eq("id", recipeId).eq("user_id", currentUser.id);
  if (error) {
    showToast("Silinemedi: " + error.message, "error");
    return;
  }
  allRecipes = allRecipes.filter(r => String(r.id) !== String(recipeId));
  showToast("Tarif silindi");
  renderRecipes();
};

window.startEditRecipe = function (recipeId) {
  const recipe = allRecipes.find(r => String(r.id) === String(recipeId));
  if (!recipe) return;
  editingRecipeId = recipe.id;
  document.getElementById("recipeModalTitle").textContent = "Tarifi Düzenle";
  document.getElementById("recipeSubmitBtn").textContent = "Değişiklikleri Kaydet";
  document.getElementById("rTitle").value = recipe.title;
  document.getElementById("rCategory").value = recipe.category;
  document.getElementById("rPrep").value = recipe.prep_time;
  document.getElementById("rCook").value = recipe.cook_time;
  document.getElementById("rServings").value = recipe.servings;
  document.getElementById("rImage").value = recipe.image_url || "";
  document.getElementById("rIngredients").value = recipe.ingredients;
  document.getElementById("rInstructions").value = recipe.instructions;
  document.getElementById("rIsPublic").checked = recipe.is_public !== false;
  recipeModal?.classList.remove("hidden");
};
