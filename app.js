import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./config.js";
import "./artworks-data.js";

const STORAGE_BUCKET = "artwork-images";
[
  { rel: "icon", type: "image/png", sizes: "32x32", href: "./icons/favicon-32.png" },
  { rel: "apple-touch-icon", sizes: "180x180", href: "./icons/apple-touch-icon.png" },
  { rel: "manifest", href: "./manifest.webmanifest" },
].forEach((attributes) => {
  const link = document.createElement("link");
  Object.assign(link, attributes);
  document.head.append(link);
});

const supabase =
  SUPABASE_URL && SUPABASE_ANON_KEY
    ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    : null;

let artworks = [];
let selectedCategory = "Toutes";
let selectedStatus = "all";
let currentDetailId = null;
let lastQrArtwork = null;
let isGalleryAdmin = false;

const $ = (selector) => document.querySelector(selector);
const viewGallery = $("#view-gallery");
const viewDetail = $("#view-detail");
const galleryGrid = $("#gallery-grid");
const galleryEmpty = $("#gallery-empty");
const detailContent = $("#detail-content");
const manageModal = $("#manage-modal");
const artworkForm = $("#artwork-form");
const manageList = $("#manage-list");
const toastEl = $("#toast");

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.remove("hidden");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toastEl.classList.add("hidden"), 3000);
}

function formatPrice(artwork) {
  if (artwork.status === "sold") return "Vendue";
  return artwork.price ? `${artwork.price} €` : "Sur demande";
}

function artworkUrl(id) {
  return `${window.location.href.split("#")[0]}#oeuvre-${encodeURIComponent(id)}`;
}

function slugify(value) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "") || `oeuvre-${Date.now()}`;
}

function newArtworkId(title) {
  const base = slugify(title);
  let id = base;
  let suffix = 2;
  while (artworks.some((artwork) => artwork.id === id)) id = `${base}-${suffix++}`;
  return id;
}

function setSetupMessage(message) {
  let banner = $("#setup-message");
  if (!banner) {
    banner = document.createElement("p");
    banner.id = "setup-message";
    banner.className = "mb-8 border border-hairline bg-paper p-4 text-sm text-muted";
    viewGallery.prepend(banner);
  }
  banner.textContent = message;
}

function loadStaticArtworks() {
  artworks = window.HAUTE_COULEUR_ARTWORKS.map((artwork) => ({
    ...artwork,
    image_url: new URL(artwork.image, window.location.href).href,
  }));
  renderCategoryFilters();
  renderGallery();
}

async function loadArtworks() {
  if (!supabase) {
    setSetupMessage("Galerie en consultation. L’espace de gestion nécessite la configuration de Supabase ; consultez le README.");
    loadStaticArtworks();
    return;
  }

  const { data, error } = await supabase
    .from("artworks")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) {
    setSetupMessage(`Supabase indisponible (${error.message}). Le catalogue local est affiché ; configurez la base avec les scripts du dossier supabase.`);
    loadStaticArtworks();
    return;
  }

  artworks = data || [];
  if (artworks.length === 0) {
    setSetupMessage("Le catalogue Supabase est vide. Le catalogue local est affiché ; exécutez supabase/seed.sql pour l’importer.");
    loadStaticArtworks();
    return;
  }
  $("#setup-message")?.remove();
  renderCategoryFilters();
  renderGallery();
  if (window.location.hash.startsWith("#oeuvre-")) handleRoute();
  else if (currentDetailId) renderDetail(currentDetailId);
}

function getFilteredArtworks() {
  return artworks.filter((artwork) => {
    const matchesCategory = selectedCategory === "Toutes" || artwork.category === selectedCategory;
    const matchesStatus = selectedStatus === "all" || artwork.status === selectedStatus;
    return matchesCategory && matchesStatus;
  });
}

function renderCategoryFilters() {
  const categories = ["Toutes", ...new Set(artworks.map((artwork) => artwork.category).filter(Boolean))];
  $("#category-filters").innerHTML = categories.map((category) => {
    const active = category === selectedCategory;
    return `<button data-category="${escapeHtml(category)}" class="cat-filter-btn px-3.5 py-1.5 text-xs uppercase tracking-[0.12em] rounded-full border transition-colors ${active ? "border-ink bg-ink text-white" : "border-hairline text-muted hover:border-ink hover:text-ink"}">${escapeHtml(category)}</button>`;
  }).join("");

  document.querySelectorAll(".cat-filter-btn").forEach((button) => {
    button.addEventListener("click", () => {
      selectedCategory = button.dataset.category;
      renderCategoryFilters();
      renderGallery();
    });
  });
}

function imageUrl(artwork) {
  if (artwork.image_path && supabase) {
    return supabase.storage.from(STORAGE_BUCKET).getPublicUrl(artwork.image_path).data.publicUrl;
  }
  return artwork.image_url || "https://placehold.co/800x600/F6F4F1/1C1C1C?text=Aquarelle";
}

function renderGallery() {
  const list = getFilteredArtworks();
  galleryGrid.innerHTML = list.map((artwork) => {
    const sold = artwork.status === "sold";
    const priceId = `price-${artwork.id}`;
    return `
      <article class="artwork-card group">
        <a href="#oeuvre-${encodeURIComponent(artwork.id)}" class="block">
          <div class="watercolor-edge w-full mb-4 overflow-hidden">
            <img src="${escapeHtml(imageUrl(artwork))}" alt="${escapeHtml(artwork.title)}" loading="lazy">
          </div>
          <div class="flex items-baseline justify-between gap-3">
            <h2 class="font-serif text-xl sm:text-[22px] text-ink leading-snug">${escapeHtml(artwork.title)}</h2>
          </div>
          <p class="text-xs text-muted mt-1 tracking-wide">${escapeHtml(artwork.format)} · ${escapeHtml(artwork.category)}</p>
        </a>
        <div class="mt-3 flex items-center gap-3">
          <button type="button" data-price-toggle="${escapeHtml(artwork.id)}" aria-controls="${escapeHtml(priceId)}" aria-expanded="false" class="px-4 py-2 rounded-full border border-hairline text-xs uppercase tracking-[0.12em] hover:border-ink transition-colors">Découvrir le prix</button>
          <span id="${escapeHtml(priceId)}" data-price-value="${escapeHtml(artwork.id)}" class="hidden text-sm font-medium ${sold ? "text-muted" : "text-ink"}">${escapeHtml(formatPrice(artwork))}</span>
        </div>
      </article>`;
  }).join("");
  galleryGrid.querySelectorAll("[data-price-toggle]").forEach((button) => {
    button.addEventListener("click", () => {
      const price = galleryGrid.querySelector(`[data-price-value="${CSS.escape(button.dataset.priceToggle)}"]`);
      if (!price) return;
      const isExpanded = button.getAttribute("aria-expanded") === "true";
      button.setAttribute("aria-expanded", String(!isExpanded));
      button.textContent = isExpanded ? "Découvrir le prix" : "Masquer le prix";
      price.classList.toggle("hidden", isExpanded);
    });
  });
  galleryEmpty.classList.toggle("hidden", list.length !== 0);
}

function renderDetail(id) {
  const index = artworks.findIndex((artwork) => artwork.id === id);
  if (index < 0) {
    viewDetail.classList.add("hidden");
    viewGallery.classList.remove("hidden");
    currentDetailId = null;
    return;
  }

  currentDetailId = id;
  const artwork = artworks[index];
  const sold = artwork.status === "sold";
  const previous = $("#btn-prev-artwork");
  const next = $("#btn-next-artwork");
  previous.disabled = index === 0;
  next.disabled = index === artworks.length - 1;
  previous.onclick = () => { if (index > 0) window.location.hash = `#oeuvre-${artworks[index - 1].id}`; };
  next.onclick = () => { if (index < artworks.length - 1) window.location.hash = `#oeuvre-${artworks[index + 1].id}`; };

  detailContent.innerHTML = `
    <div class="lg:col-span-7">
      <div id="detail-zoom-trigger" class="watercolor-edge w-full cursor-zoom-in group" title="Cliquer pour agrandir">
        <img src="${escapeHtml(imageUrl(artwork))}" alt="${escapeHtml(artwork.title)}">
      </div>
      <p class="text-[11px] text-muted mt-3">Touchez l’aquarelle pour l’observer en plein écran</p>
    </div>
    <div class="lg:col-span-5 flex flex-col gap-6">
      <div>
        <div class="flex items-center gap-3 mb-3">
          <span class="text-[11px] uppercase tracking-[0.16em] text-muted">${escapeHtml(artwork.category)}</span>
          <span class="text-hairline">•</span>
          <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] uppercase tracking-[0.12em] ${sold ? "bg-hairline text-muted" : "bg-ink text-white"}">${sold ? "Vendue" : "Disponible"}</span>
        </div>
        <h1 class="font-serif text-3xl sm:text-4xl text-ink leading-tight">${escapeHtml(artwork.title)}</h1>
        <div class="mt-3 text-xl font-medium text-ink">${sold ? '<span class="text-muted font-normal">Collection particulière</span>' : escapeHtml(formatPrice(artwork))}</div>
      </div>
      <div class="border-t border-hairline pt-6 space-y-5 text-sm leading-relaxed">
        <div><h2 class="text-[11px] uppercase tracking-[0.16em] text-muted mb-1">Format & Support</h2><p>${escapeHtml(artwork.format)} — ${escapeHtml(artwork.medium || "Papier 100 % coton 300 g/m², pigments extra-fins")}</p></div>
        <div><h2 class="text-[11px] uppercase tracking-[0.16em] text-muted mb-1">Description / Explication</h2><p>${escapeHtml(artwork.description || "—")}</p></div>
        <div><h2 class="text-[11px] uppercase tracking-[0.16em] text-muted mb-1">Symbolique</h2><p class="font-serif italic text-lg">« ${escapeHtml(artwork.symbolism || "Une invitation à la contemplation.")} »</p></div>
        <div class="pt-3 border-t border-hairline"><h2 class="text-[11px] uppercase tracking-[0.16em] text-muted mb-1">Authenticité</h2><p class="text-xs text-muted">Œuvre originale signée <span class="font-serif italic">. Marchand .</span> et authentifiée par le timbre sec <strong>DM</strong>.</p></div>
      </div>
      <div class="pt-4"><button id="btn-open-qr" class="w-full px-5 py-3 rounded-full bg-ink text-white text-xs uppercase tracking-[0.14em]">QR Code de l’œuvre</button></div>
    </div>`;

  $("#detail-zoom-trigger").addEventListener("click", () => {
    $("#lightbox-img").src = imageUrl(artwork);
    $("#lightbox-img").alt = artwork.title;
    $("#lightbox-modal").classList.remove("hidden");
  });
  $("#btn-open-qr").addEventListener("click", () => openQrModal(artwork));
  viewGallery.classList.add("hidden");
  viewDetail.classList.remove("hidden");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function handleRoute() {
  const hash = window.location.hash || "#/";
  if (hash.startsWith("#oeuvre-")) {
    const id = decodeURIComponent(hash.slice("#oeuvre-".length));
    const isNewVisit = id !== currentDetailId;
    renderDetail(id);
    if (isNewVisit && currentDetailId && supabase) {
      supabase.rpc("record_artwork_view", { p_artwork_id: id }).then(({ error }) => {
        if (error) console.error(`Impossible de comptabiliser la consultation de l’œuvre ${id} :`, error.message);
      });
    }
  } else {
    currentDetailId = null;
    viewDetail.classList.add("hidden");
    viewGallery.classList.remove("hidden");
    renderGallery();
  }
}

function renderManageList() {
  $("#manage-count").textContent = artworks.length;
  manageList.innerHTML = artworks.map((artwork) => `
    <div class="py-3 flex items-center gap-3">
      <img src="${escapeHtml(imageUrl(artwork))}" alt="" class="w-12 h-10 object-cover rounded border border-hairline bg-paper">
      <div class="flex-1 min-w-0"><div class="font-serif text-base truncate">${escapeHtml(artwork.title)}</div><div class="text-[11px] text-muted">${escapeHtml(artwork.category)} · ${escapeHtml(formatPrice(artwork))}</div></div>
      <button data-edit="${escapeHtml(artwork.id)}" class="text-[11px] px-2.5 py-1 rounded-full border border-hairline">Modifier</button>
      <button data-del="${escapeHtml(artwork.id)}" class="text-[11px] px-2.5 py-1 rounded-full border border-hairline text-red-600">Suppr.</button>
    </div>`).join("");

  manageList.querySelectorAll("[data-edit]").forEach((button) => button.addEventListener("click", () => {
    const artwork = artworks.find((item) => item.id === button.dataset.edit);
    if (!artwork) return;
    $("#field-id").value = artwork.id;
    $("#field-title").value = artwork.title;
    $("#field-category").value = artwork.category;
    $("#field-format").value = artwork.format;
    $("#field-price").value = artwork.price ?? "";
    $("#field-status").value = artwork.status;
    $("#field-medium").value = artwork.medium || "";
    $("#field-description").value = artwork.description || "";
    $("#field-symbolism").value = artwork.symbolism || "";
    $("#field-image-url").value = artwork.image_path ? "" : artwork.image_url || "";
    $("#form-heading").textContent = "Modifier l’aquarelle";
    $("#btn-cancel-edit").classList.remove("hidden");
    artworkForm.scrollIntoView({ behavior: "smooth" });
  }));

  manageList.querySelectorAll("[data-del]").forEach((button) => button.addEventListener("click", async () => {
    const artwork = artworks.find((item) => item.id === button.dataset.del);
    if (!artwork || !window.confirm(`Supprimer « ${artwork.title} » ?`)) return;
    const { error } = await supabase.from("artworks").delete().eq("id", artwork.id);
    if (error) return showToast(`Suppression impossible : ${error.message}`);
    if (artwork.image_path) {
      const { error: storageError } = await supabase.storage.from(STORAGE_BUCKET).remove([artwork.image_path]);
      if (storageError) console.error("Image non supprimée :", storageError.message);
    }
    if (currentDetailId === artwork.id) window.location.hash = "#/";
    await loadArtworks();
    renderManageList();
    await loadArtworkAnalytics();
    showToast("Œuvre supprimée.");
  }));
}

async function loadArtworkAnalytics() {
  const message = $("#analytics-message");
  const list = $("#analytics-list");
  message.textContent = "Chargement des consultations…";
  list.innerHTML = "";
  const { data, error } = await supabase.rpc("get_artwork_view_counts");
  if (error) {
    message.textContent = `Impossible de charger les statistiques : ${error.message}`;
    return;
  }
  const rows = data || [];
  message.textContent = rows.length ? `${rows.length} œuvres · classement par consultations` : "Aucune œuvre à afficher.";
  list.innerHTML = rows.map((row) => `
    <tr class="border-t border-hairline">
      <td class="py-2 pr-4">${escapeHtml(row.artwork_title)}</td>
      <td class="py-2 text-right tabular-nums">${Number(row.view_count).toLocaleString("fr-FR")}</td>
    </tr>`).join("");
}

function resetForm() {
  artworkForm.reset();
  $("#field-id").value = "";
  $("#form-heading").textContent = "Nouvelle aquarelle";
  $("#btn-cancel-edit").classList.add("hidden");
}

async function saveArtwork(event) {
  event.preventDefault();
  if (!isGalleryAdmin) return showToast("Connectez-vous avec un compte administrateur.");

  const existingId = $("#field-id").value;
  const title = $("#field-title").value.trim();
  const id = existingId || newArtworkId(title);
  const file = $("#field-image-file").files[0];
  const oldArtwork = artworks.find((artwork) => artwork.id === existingId);
  let imagePath = oldArtwork?.image_path || null;
  let imageURL = $("#field-image-url").value.trim() || (imagePath ? null : oldArtwork?.image_url || null);
  let newlyUploadedImagePath = null;

  if (file) {
    const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/avif"];
    if (!allowedTypes.includes(file.type) || file.size > 10 * 1024 * 1024) {
      return showToast("Choisissez une image JPEG, PNG, WebP ou AVIF de 10 Mo maximum.");
    }
    imagePath = `${id}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "-")}`;
    const { error: uploadError } = await supabase.storage.from(STORAGE_BUCKET).upload(imagePath, file, {
      contentType: file.type,
      cacheControl: "3600",
    });
    if (uploadError) return showToast(`Envoi de l’image impossible : ${uploadError.message}`);
    newlyUploadedImagePath = imagePath;
    imageURL = null;
  } else if ($("#field-image-url").value.trim()) {
    imagePath = null;
  }

  const record = {
    id,
    title,
    category: $("#field-category").value,
    format: $("#field-format").value.trim() || "A4 (21 × 29,7 cm)",
    medium: $("#field-medium").value.trim(),
    price: Number($("#field-price").value) || 0,
    status: $("#field-status").value,
    description: $("#field-description").value.trim(),
    symbolism: $("#field-symbolism").value.trim(),
    image_path: imagePath,
    image_url: imageURL,
  };

  const request = existingId
    ? supabase.from("artworks").update(record).eq("id", existingId)
    : supabase.from("artworks").insert(record);
  const { error } = await request;
  if (error) {
    if (newlyUploadedImagePath) {
      const { error: cleanupError } = await supabase.storage.from(STORAGE_BUCKET).remove([newlyUploadedImagePath]);
      if (cleanupError) console.error("Image temporaire non supprimée :", cleanupError.message);
    }
    return showToast(`Enregistrement impossible : ${error.message}`);
  }
  if (oldArtwork?.image_path && oldArtwork.image_path !== imagePath) {
    const { error: cleanupError } = await supabase.storage.from(STORAGE_BUCKET).remove([oldArtwork.image_path]);
    if (cleanupError) console.error("Ancienne image non supprimée :", cleanupError.message);
  }

  resetForm();
  await loadArtworks();
  renderManageList();
  await loadArtworkAnalytics();
  showToast(existingId ? "Œuvre mise à jour." : "Nouvelle œuvre ajoutée.");
}

function addAdminControls() {
  const content = manageModal.querySelector(".p-6");
  manageModal.querySelector(".sticky p").textContent = "Espace administrateur sécurisé";
  artworkForm.insertAdjacentHTML("beforebegin", `
    <section id="artwork-analytics" class="hidden rounded-xl border border-hairline p-5">
      <div class="flex items-center justify-between gap-3">
        <div>
          <h4 class="font-serif text-xl">Consultations des œuvres</h4>
          <p id="analytics-message" class="text-xs text-muted mt-1"></p>
        </div>
        <button id="btn-refresh-analytics" type="button" class="text-xs underline underline-offset-4">Actualiser</button>
      </div>
      <div class="mt-3 max-h-64 overflow-auto">
        <table class="w-full text-sm">
          <thead><tr><th class="pb-2 text-left text-[11px] uppercase tracking-[0.12em] text-muted">Œuvre</th><th class="pb-2 text-right text-[11px] uppercase tracking-[0.12em] text-muted">Consultations</th></tr></thead>
          <tbody id="analytics-list"></tbody>
        </table>
      </div>
    </section>`);
  content.insertAdjacentHTML("afterbegin", `
    <div id="admin-auth-panel" class="mb-6 rounded-xl border border-hairline bg-paper p-5">
      <h4 class="font-serif text-xl mb-2">Connexion administrateur</h4>
      <p id="admin-auth-message" class="text-sm text-muted mb-4"></p>
      <form id="admin-login-form" class="space-y-3">
        <label class="block text-xs text-muted">Adresse e-mail<input id="admin-email" type="email" autocomplete="username" required class="mt-1 w-full rounded-lg border border-hairline bg-white px-3 py-2 text-sm"></label>
        <label class="block text-xs text-muted">Mot de passe<input id="admin-password" type="password" autocomplete="current-password" required class="mt-1 w-full rounded-lg border border-hairline bg-white px-3 py-2 text-sm"></label>
        <button type="submit" class="px-5 py-2.5 rounded-full bg-ink text-white text-xs uppercase tracking-[0.14em]">Se connecter</button>
        <button id="btn-forgot-password" type="button" class="block text-xs underline underline-offset-4">Mot de passe oublié ?</button>
      </form>
      <form id="admin-recovery-form" class="hidden space-y-3">
        <label class="block text-xs text-muted">Nouveau mot de passe<input id="admin-new-password" type="password" autocomplete="new-password" minlength="8" required class="mt-1 w-full rounded-lg border border-hairline bg-white px-3 py-2 text-sm"></label>
        <button type="submit" class="px-5 py-2.5 rounded-full bg-ink text-white text-xs uppercase tracking-[0.14em]">Enregistrer le nouveau mot de passe</button>
      </form>
    </div>
    <div id="admin-toolbar" class="hidden mb-4 flex items-center justify-between">
      <span class="text-xs text-muted">Connecté à l’espace administrateur</span>
      <button id="btn-admin-logout" class="text-xs underline underline-offset-4">Déconnexion</button>
    </div>`);

  $("#admin-login-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const { error } = await supabase.auth.signInWithPassword({
      email: $("#admin-email").value.trim(),
      password: $("#admin-password").value,
    });
    if (error) {
      $("#admin-auth-message").textContent = `Connexion impossible : ${error.message}`;
      return;
    }
    await verifyAdmin();
  });
  $("#btn-forgot-password").addEventListener("click", async () => {
    const email = $("#admin-email").value.trim();
    if (!email) {
      $("#admin-auth-message").textContent = "Saisissez votre adresse e-mail pour recevoir un lien de réinitialisation.";
      $("#admin-email").focus();
      return;
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.href.split("#")[0],
    });
    $("#admin-auth-message").textContent = error
      ? `Envoi du lien impossible : ${error.message}`
      : "Si un compte correspond à cette adresse, un lien de réinitialisation vient d’être envoyé. Vérifiez aussi vos courriers indésirables.";
  });
  $("#admin-recovery-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const password = $("#admin-new-password").value;
    if (password.length < 8) {
      $("#admin-auth-message").textContent = "Choisissez un mot de passe d’au moins 8 caractères.";
      return;
    }
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      $("#admin-auth-message").textContent = `Modification du mot de passe impossible : ${error.message}`;
      return;
    }
    const { error: signOutError } = await supabase.auth.signOut();
    $("#admin-recovery-form").classList.add("hidden");
    $("#admin-login-form").classList.remove("hidden");
    $("#admin-new-password").value = "";
    $("#admin-auth-message").textContent = signOutError
      ? `Mot de passe modifié. Déconnectez-vous puis reconnectez-vous : ${signOutError.message}`
      : "Mot de passe modifié. Vous pouvez maintenant vous connecter.";
  });
  supabase?.auth.onAuthStateChange((event) => {
    if (event !== "PASSWORD_RECOVERY") return;
    manageModal.classList.remove("hidden");
    $("#admin-login-form").classList.add("hidden");
    $("#admin-recovery-form").classList.remove("hidden");
    $("#admin-auth-message").textContent = "Choisissez un nouveau mot de passe pour votre compte administrateur.";
  });
  $("#btn-admin-logout").addEventListener("click", async () => {
    const { error } = await supabase.auth.signOut();
    if (error) return showToast(`Déconnexion impossible : ${error.message}`);
    setAdminView(false);
  });
  $("#btn-refresh-analytics").addEventListener("click", loadArtworkAnalytics);
}

async function verifyAdmin() {
  if (!supabase) return setAdminView(false, "Configurez Supabase avant de vous connecter.");
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) return setAdminView(false, `Session indisponible : ${sessionError.message}`);
  if (!sessionData.session) return setAdminView(false);

  const { data, error } = await supabase.rpc("is_gallery_admin");
  if (error || data !== true) {
    const { error: signOutError } = await supabase.auth.signOut();
    const message = error
      ? `Vérification du compte impossible : ${error.message}`
      : "Ce compte n’a pas les droits administrateur.";
    return setAdminView(false, signOutError ? `${message} La déconnexion a aussi échoué : ${signOutError.message}` : message);
  }
  setAdminView(true);
}

function setAdminView(authorized, message = "") {
  isGalleryAdmin = authorized;
  $("#admin-auth-panel").classList.toggle("hidden", authorized);
  $("#admin-toolbar").classList.toggle("hidden", !authorized);
  artworkForm.classList.toggle("hidden", !authorized);
  $("#artwork-analytics").classList.toggle("hidden", !authorized);
  manageModal.querySelector("#manage-list").parentElement.classList.toggle("hidden", !authorized);
  $("#admin-auth-message").textContent = message;
  if (authorized) {
    renderManageList();
    loadArtworkAnalytics();
    loadArtworks();
  }
}

function openManageModal() {
  manageModal.classList.remove("hidden");
  setAdminView(false, supabase ? "" : "Ajoutez l’URL et la clé anon de Supabase dans config.js, puis appliquez supabase/setup.sql.");
  if (supabase) verifyAdmin();
}

function closeManageModal() {
  manageModal.classList.add("hidden");
  resetForm();
}

function openQrModal(artwork) {
  lastQrArtwork = artwork;
  const url = artworkUrl(artwork.id);
  const holder = $("#qr-canvas-holder");
  holder.innerHTML = "";
  if (typeof QRCode !== "undefined") {
    new QRCode(holder, { text: url, width: 170, height: 170, colorDark: "#1C1C1C", colorLight: "#FFFFFF", correctLevel: QRCode.CorrectLevel.M });
  } else {
    holder.textContent = "Bibliothèque QR indisponible.";
  }
  $("#qr-title").textContent = artwork.title;
  $("#qr-format").textContent = artwork.format;
  $("#qr-price").textContent = formatPrice(artwork);
  $("#qr-url-preview").textContent = url;
  $("#qr-modal").classList.remove("hidden");
}

function renderExpoCartels() {
  $("#expo-cartels-grid").innerHTML = artworks.map((artwork) => `
    <div class="border border-hairline bg-paper rounded-xl p-5 text-center flex flex-col items-center">
      <div id="expo-qr-${escapeHtml(artwork.id)}" class="bg-white p-2.5 rounded-lg border border-hairline mb-3"></div>
      <div class="font-serif text-lg">${escapeHtml(artwork.title)}</div>
      <div class="text-[11px] text-muted mt-0.5">${escapeHtml(artwork.format)}</div>
      <div class="text-xs font-medium mt-1.5">${escapeHtml(formatPrice(artwork))}</div>
    </div>`).join("");
  artworks.forEach((artwork) => {
    const target = $(`#expo-qr-${CSS.escape(artwork.id)}`);
    if (target && typeof QRCode !== "undefined") new QRCode(target, { text: artworkUrl(artwork.id), width: 120, height: 120 });
  });
  $("#expo-modal").classList.remove("hidden");
}

function printCartels(list) {
  const content = $("#print-cartel-content");
  content.innerHTML = `<div class="grid grid-cols-2 gap-6">${list.map((artwork) => `
    <div class="border border-neutral-300 rounded-xl p-6 text-center bg-white break-inside-avoid">
      <div id="print-qr-${escapeHtml(artwork.id)}" class="flex justify-center mb-3"></div>
      <div class="font-serif text-xl">${escapeHtml(artwork.title)}</div>
      <div class="text-xs text-muted mt-1">${escapeHtml(artwork.format)}</div>
      <div class="text-sm font-medium mt-1.5">${escapeHtml(formatPrice(artwork))}</div>
      <div class="text-[9px] uppercase tracking-[0.16em] text-muted mt-3">Haute-Couleur · David Marchand</div>
    </div>`).join("")}</div>`;
  list.forEach((artwork) => {
    const target = $(`#print-qr-${CSS.escape(artwork.id)}`);
    if (target && typeof QRCode !== "undefined") new QRCode(target, { text: artworkUrl(artwork.id), width: 130, height: 130 });
  });
  setTimeout(() => window.print(), 250);
}

function exportArtworks() {
  const blob = new Blob([JSON.stringify(artworks, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "haute-couleur-oeuvres.json";
  anchor.click();
  URL.revokeObjectURL(url);
}

document.querySelectorAll(".status-filter-btn").forEach((button) => button.addEventListener("click", () => {
  selectedStatus = button.dataset.status;
  document.querySelectorAll(".status-filter-btn").forEach((filter) => {
    const active = filter.dataset.status === selectedStatus;
    filter.className = `status-filter-btn px-3 py-1.5 rounded-full border transition-colors ${active ? "border-ink bg-ink text-white" : "border-hairline text-muted hover:border-ink hover:text-ink"}`;
  });
  renderGallery();
}));

$("#btn-reset-filters").addEventListener("click", () => {
  selectedCategory = "Toutes";
  selectedStatus = "all";
  renderCategoryFilters();
  document.querySelector('.status-filter-btn[data-status="all"]').click();
});
$("#btn-open-manage").addEventListener("click", openManageModal);
$("#btn-footer-manage").addEventListener("click", openManageModal);
$("#btn-close-manage").addEventListener("click", closeManageModal);
manageModal.addEventListener("click", (event) => { if (event.target === manageModal) closeManageModal(); });
$("#btn-cancel-edit").addEventListener("click", resetForm);
$("#btn-reset-demo").classList.add("hidden");
artworkForm.addEventListener("submit", saveArtwork);
$("#btn-export-json").addEventListener("click", exportArtworks);
$("#btn-expo-qr").addEventListener("click", renderExpoCartels);
$("#btn-footer-expo").addEventListener("click", renderExpoCartels);
$("#btn-close-expo").addEventListener("click", () => $("#expo-modal").classList.add("hidden"));
$("#expo-modal").addEventListener("click", (event) => { if (event.target === $("#expo-modal")) $("#expo-modal").classList.add("hidden"); });
$("#btn-print-all-cartels").addEventListener("click", () => printCartels(artworks));
$("#btn-close-qr").addEventListener("click", () => $("#qr-modal").classList.add("hidden"));
$("#qr-modal").addEventListener("click", (event) => { if (event.target === $("#qr-modal")) $("#qr-modal").classList.add("hidden"); });
$("#btn-copy-qr-url").addEventListener("click", async () => {
  if (!lastQrArtwork) return;
  try {
    await navigator.clipboard.writeText(artworkUrl(lastQrArtwork.id));
    showToast("Lien permanent copié !");
  } catch (error) {
    showToast(`Copie impossible : ${error.message}`);
  }
});
$("#btn-print-single-cartel").addEventListener("click", () => { if (lastQrArtwork) printCartels([lastQrArtwork]); });
$("#lightbox-modal").addEventListener("click", () => $("#lightbox-modal").classList.add("hidden"));
$("#btn-close-lightbox").addEventListener("click", () => $("#lightbox-modal").classList.add("hidden"));
window.addEventListener("hashchange", handleRoute);
$("#year").textContent = new Date().getFullYear();
addAdminControls();
handleRoute();
renderCategoryFilters();
loadArtworks();
