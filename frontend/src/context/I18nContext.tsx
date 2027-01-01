import React, { createContext, useContext, useEffect, useMemo, useState } from "react";

export type Lang = "es" | "en";
export type LangPref = "auto" | Lang;

const LANG_STORAGE_KEY = "lixta_language";

const CATEGORY_EN: Record<string, string> = {
  "Frutas y Verduras": "Produce",
  "Panadería": "Bakery",
  "Lácteos y Huevos": "Dairy & Eggs",
  "Carnes y Pescados": "Meat & Fish",
  "Despensa": "Pantry",
  "Bebidas": "Drinks",
  "Congelados": "Frozen",
  "Limpieza y Hogar": "Cleaning & Home",
  "Higiene": "Personal Care",
  "Otros": "Other",
};

const es = {
  // General & Header
  loadingApp: "Cargando Lixta...",
  helloUser: (name: string) => `Hola, ${name}`,
  liveSyncTitle: "Sincronización en tiempo real activa",
  liveBadge: "En vivo",
  recipesButton: "Recetas",
  recipesTitle: "Recetas y packs",
  syncNowTitle: "Sincronizar ahora",
  settingsTitle: "Ajustes",
  offlineBanner: "Modo sin conexión · Puedes seguir tachando y añadiendo productos.",
  offlinePending: (n: number) => ` (${n} pendientes de sincronizar)`,
  emptyTitle: "Todo comprado",
  emptyHintPrefix: "Di",
  emptyAlexaExample: '"Alexa, dile a mi cesta que añada leche y pan"',
  purchasedHeader: (n: number) =>
    `Recientes (${n}) · toca para volver a añadir`,
  clearPurchased: "Limpiar",
  defaultListName: "Compra",
  myListsHeading: "Mis listas",
  editItemTitle: "Editar producto",
  saveChangesBtn: "Guardar cambios",
  quantityLabel: "Cantidad o nota",
  categoryLabel: "Pasillo / Sección",
  photoLabel: "Foto del producto (para localizarlo en el súper)",
  cameraBtn: "Cámara",
  galleryBtn: "Galería",
  removePhotoBtn: "Quitar foto",
  uploadingPhoto: "Subiendo foto...",
  zoomPhotoTitle: "Ver foto en grande",
  photoUploadErr: "No se pudo guardar la foto",

  // Login
  loginSubtitle: "Tu lista de la compra inteligente con Alexa",
  connOk: (url: string) => `Conectado · ${url}`,
  connErr: (url: string) => `Sin conexión · ${url || "configurar"}`,
  connChecking: (url: string) => `Conectando a ${url}...`,
  orWithUsername: "o con usuario",
  googleReadyHintBefore: "Google Auth listo — añade",
  googleReadyHintMiddle: "en",
  googleReadyHintAfter: "para activar el botón de Google.",
  displayNameLabel: "Nombre visible",
  displayNamePlaceholder: "Ej. Sergio",
  usernameLabel: "Usuario",
  passwordLabel: "Contraseña",
  signingIn: "Entrando...",
  signIn: "Iniciar sesión",
  createAccount: "Crear cuenta",
  demoUserLabel: "Usuario de prueba:",
  demoPassLabel: "Contraseña:",
  createNewAccount: "Crear cuenta nueva",
  alreadyHaveAccount: "Ya tengo cuenta",
  serverBtn: "Servidor",
  serverUrlHelp: "URL de tu Raspberry Pi (Android APK / pruebas):",
  saveAndTestConn: "Guardar y probar conexión",
  authError: "Error de autenticación",

  // ListSelector
  sharedTooltip: (n: number) => `Compartida (${n} personas)`,
  shareListTitle: "Compartir lista en familia",
  deleteListTitle: "Eliminar lista",
  leaveListTitle: "Salir de la lista",
  confirmDeleteList: (name: string) => `¿Eliminar la lista "${name}"?`,
  confirmLeaveList: (name: string) => `¿Salir de la lista compartida "${name}"?`,
  newListBtn: "Nueva",
  joinListBtn: "Unirme",
  newListPlaceholder: "Ej. Farmacia, Mercadona...",
  createBtn: "Crear",
  joinCodePlaceholder: "Código de invitación (ej. A7K3-9M2P)",
  joiningBtn: "Uniendo...",

  // QuickAddBar
  quickAddPlaceholder: "Busca o añade (ej. leche, 2 kg de patatas y pan)...",
  scanBarcodeTitle: "Escanear código de barras",
  voiceInputTitle: "Dictar por voz",
  addBtn: "Añadir",
  savedByYou: " · Guardado por ti",
  inListBadge: "En la lista",
  addCustomQuote: (txt: string) => `Añadir «${txt}»`,
  newProductHint: "Producto nuevo — se recordará para futuras búsquedas",
  customPhraseHint: "Añadir como producto nuevo o frase personalizada",

  // FavoritesStrip
  favoritesHeading: "Lo de siempre",

  // ItemCard
  specPlaceholder: "Cantidad o nota (ej. 2 litros)",
  urgentLabel: "Urgente",
  removeUrgentTitle: "Quitar urgente",
  markUrgentTitle: "Marcar urgente",
  editTitle: "Editar",
  deleteTitle: "Eliminar",
  decreaseQtyTitle: "Restar cantidad",
  increaseQtyTitle: "Sumar cantidad",

  // RecipesModal
  recipesModalTitle: "Recetas y Packs",
  recipesModalSubtitle: (listName: string) =>
    `Añade todos los ingredientes a «${listName}» en 1 toque o desde Alexa`,
  recipeNamePlaceholder: "Nombre (ej. Barbacoa, Paella, Desayuno...)",
  recipeIngredientsPlaceholder:
    "Un ingrediente por línea o separados por comas:\n2 kilos de chorizo\n1 barra de pan\n6 cervezas",
  cancelBtn: "Cancelar",
  savingBtn: "Guardando...",
  savePackBtn: "Guardar pack",
  createRecipeBtn: "Crear nueva receta o pack",
  loadingRecipes: "Cargando recetas...",
  addedBadge: "Añadida",
  addCountBtn: (n: number) => `Añadir (${n})`,
  deleteRecipeTitle: "Eliminar receta",
  confirmDeleteRecipe: (name: string) => `¿Eliminar el pack «${name}»?`,
  errLoadRecipes: "No se pudieron cargar las recetas",
  errCreateRecipe: "No se pudo crear la receta",
  errApplyRecipe: "No se pudo añadir la receta",

  // BarcodeScannerModal
  barcodeModalTitle: "Escanear código de barras",
  cameraError:
    "No se pudo abrir la cámara (revisa permisos o escribe el código manualmente abajo).",
  barcodeErrLookup: "No se pudo consultar el código de barras",
  barcodeInputPlaceholder: "O escribe el código EAN (ej. 8480000105301)",
  searchBtn: "Buscar",
  searchingBarcode: "Buscando producto en Open Food Facts...",
  productFound: (cat: string) => `Producto encontrado (${cat})`,
  productNotFound: (code: string) =>
    `No está en Open Food Facts (EAN ${code}). Escribe el nombre para añadirlo:`,
  productNamePlaceholder: "Nombre del producto",
  productSpecPlaceholder: "Cantidad / marca (opcional)",
  addingBtn: "Añadiendo...",
  addToMyListBtn: "Añadir a mi lista",

  // ShareListModal
  shareTitle: (name: string) => `Compartir ${name || "lista"}`,
  shareInviteText: (listName: string, code: string, url: string) =>
    `Únete a mi lista «${listName}» en Lixta con el código ${code}: ${url}`,
  shareSheetTitle: (listName: string) => `Lista ${listName} · Lixta`,
  confirmLeaveShared: "¿Salir de esta lista compartida?",
  confirmRemoveMember: (name: string) => `¿Quitar a ${name} de esta lista?`,
  errRemoveMember: "No se pudo quitar el miembro",
  loadingMembers: "Cargando miembros...",
  membersCount: (n: number) => `Miembros (${n})`,
  youSuffix: " (tú)",
  roleOwner: "Propietario",
  roleMember: "Miembro",
  removeTitle: "Quitar",
  inviteFamilyTitle: "Invitar a un familiar",
  newCodeBtn: "Nuevo código",
  generateCodeBtn: "Generar código",
  copiedBtn: "Copiado",
  copyBtn: "Copiar",
  sendInviteBtn: "Enviar invitación (WhatsApp / Enlace)",
  inviteValidityHint:
    "Válido durante 7 días. La otra persona solo tiene que pulsar «Unirme» e introducir el código.",
  generateInviteFullBtn: "Generar código de invitación",

  // SettingsModal
  settingsHeading: "Ajustes",
  languageLabel: "Idioma",
  languageDesc: "Detecta el idioma del dispositivo o elígelo manualmente",
  langAuto: "Auto",
  groupBySectionsLabel: "Organizar por secciones",
  groupBySectionsDesc: "Agrupa los productos por pasillos del supermercado",
  themeLabel: (theme: "dark" | "light") =>
    `Tema ${theme === "light" ? "claro" : "oscuro"}`,
  themeDesc: "Cambia entre aspecto oscuro y claro de alto contraste",
  keepAwakeLabel: "Pantalla encendida (súper)",
  keepAwakeDesc: "Evita que se bloquee la pantalla mientras compras",
  changePasswordTitle: "Cambiar contraseña",
  hideLabel: "Ocultar",
  openLabel: "Abrir",
  currentPwdPlaceholder: "Contraseña actual",
  newPwdPlaceholder: "Nueva contraseña (mín. 4 caracteres)",
  pwdTooShort: "La nueva contraseña debe tener al menos 4 caracteres.",
  pwdUpdatedOk: "Contraseña actualizada correctamente ✓",
  pwdUpdateErr: "No se pudo cambiar la contraseña",
  updatingBtn: "Actualizando...",
  saveNewPwdBtn: "Guardar nueva contraseña",
  serverSectionLabel: "Servidor Raspberry Pi / API",
  savedBtn: "Guardado ✓",
  saveServerUrlBtn: "Guardar URL del servidor",
  alexaSectionTitle: "Skill nativa de Amazon Alexa",
  alexaSectionDesc1: "Endpoint HTTPS:",
  alexaSectionDesc2: "· Account Linking:",
  alexaSectionAnd: "y",
  logoutBtn: "Cerrar sesión",
};

const en: typeof es = {
  // General & Header
  loadingApp: "Loading Lixta...",
  helloUser: (name: string) => `Hi, ${name}`,
  liveSyncTitle: "Real-time sync active",
  liveBadge: "Live",
  recipesButton: "Recipes",
  recipesTitle: "Recipes & packs",
  syncNowTitle: "Sync now",
  settingsTitle: "Settings",
  offlineBanner: "Offline mode · You can still check off and add items.",
  offlinePending: (n: number) => ` (${n} pending sync)`,
  emptyTitle: "All caught up",
  emptyHintPrefix: "Say",
  emptyAlexaExample: '"Alexa, tell my basket to add milk and bread"',
  purchasedHeader: (n: number) =>
    `Recent (${n}) · tap to add back`,
  clearPurchased: "Clear",
  defaultListName: "Shopping",
  myListsHeading: "My lists",
  editItemTitle: "Edit item",
  saveChangesBtn: "Save changes",
  quantityLabel: "Quantity or note",
  categoryLabel: "Aisle / Section",
  photoLabel: "Product photo (to spot it in-store)",
  cameraBtn: "Camera",
  galleryBtn: "Gallery",
  removePhotoBtn: "Remove photo",
  uploadingPhoto: "Uploading photo...",
  zoomPhotoTitle: "View full photo",
  photoUploadErr: "Could not save photo",

  // Login
  loginSubtitle: "Your smart voice-first shopping list with Alexa",
  connOk: (url: string) => `Connected · ${url}`,
  connErr: (url: string) => `Offline · ${url || "configure"}`,
  connChecking: (url: string) => `Connecting to ${url}...`,
  orWithUsername: "or with username",
  googleReadyHintBefore: "Google Auth ready — add",
  googleReadyHintMiddle: "in",
  googleReadyHintAfter: "to enable the Google Sign-In button.",
  displayNameLabel: "Display name",
  displayNamePlaceholder: "e.g. Alex",
  usernameLabel: "Username",
  passwordLabel: "Password",
  signingIn: "Signing in...",
  signIn: "Sign in",
  createAccount: "Create account",
  demoUserLabel: "Test user:",
  demoPassLabel: "Password:",
  createNewAccount: "Create new account",
  alreadyHaveAccount: "I already have an account",
  serverBtn: "Server",
  serverUrlHelp: "Your Raspberry Pi / API URL (Android APK / testing):",
  saveAndTestConn: "Save & test connection",
  authError: "Authentication error",

  // ListSelector
  sharedTooltip: (n: number) => `Shared (${n} people)`,
  shareListTitle: "Share list with family",
  deleteListTitle: "Delete list",
  leaveListTitle: "Leave list",
  confirmDeleteList: (name: string) => `Delete list "${name}"?`,
  confirmLeaveList: (name: string) => `Leave shared list "${name}"?`,
  newListBtn: "New",
  joinListBtn: "Join",
  newListPlaceholder: "e.g. Pharmacy, Costco...",
  createBtn: "Create",
  joinCodePlaceholder: "Invite code (e.g. A7K3-9M2P)",
  joiningBtn: "Joining...",

  // QuickAddBar
  quickAddPlaceholder: "Search or add (e.g. milk, 2 lb potatoes and bread)...",
  scanBarcodeTitle: "Scan barcode",
  voiceInputTitle: "Voice input",
  addBtn: "Add",
  savedByYou: " · Saved by you",
  inListBadge: "On list",
  addCustomQuote: (txt: string) => `Add "${txt}"`,
  newProductHint: "New item — remembered for future searches",
  customPhraseHint: "Add as custom item or multi-item phrase",

  // FavoritesStrip
  favoritesHeading: "Usual items",

  // ItemCard
  specPlaceholder: "Quantity or note (e.g. 2 liters)",
  urgentLabel: "Urgent",
  removeUrgentTitle: "Remove urgent",
  markUrgentTitle: "Mark as urgent",
  editTitle: "Edit",
  deleteTitle: "Delete",
  decreaseQtyTitle: "Decrease quantity",
  increaseQtyTitle: "Increase quantity",

  // RecipesModal
  recipesModalTitle: "Recipes & Packs",
  recipesModalSubtitle: (listName: string) =>
    `Add all ingredients to "${listName}" in 1 tap or via Alexa`,
  recipeNamePlaceholder: "Name (e.g. BBQ, Pasta night, Breakfast...)",
  recipeIngredientsPlaceholder:
    "One ingredient per line or comma-separated:\n2 lbs chicken\n1 loaf of bread\n6 beers",
  cancelBtn: "Cancel",
  savingBtn: "Saving...",
  savePackBtn: "Save pack",
  createRecipeBtn: "Create new recipe or pack",
  loadingRecipes: "Loading recipes...",
  addedBadge: "Added",
  addCountBtn: (n: number) => `Add (${n})`,
  deleteRecipeTitle: "Delete recipe",
  confirmDeleteRecipe: (name: string) => `Delete pack "${name}"?`,
  errLoadRecipes: "Could not load recipes",
  errCreateRecipe: "Could not create recipe",
  errApplyRecipe: "Could not add recipe",

  // BarcodeScannerModal
  barcodeModalTitle: "Scan barcode",
  cameraError:
    "Could not open camera (check permissions or type the barcode below).",
  barcodeErrLookup: "Could not look up barcode",
  barcodeInputPlaceholder: "Or enter EAN/UPC code (e.g. 8480000105301)",
  searchBtn: "Search",
  searchingBarcode: "Looking up product on Open Food Facts...",
  productFound: (cat: string) => `Product found (${cat})`,
  productNotFound: (code: string) =>
    `Not found on Open Food Facts (EAN ${code}). Type a name to add it:`,
  productNamePlaceholder: "Product name",
  productSpecPlaceholder: "Quantity / brand (optional)",
  addingBtn: "Adding...",
  addToMyListBtn: "Add to my list",

  // ShareListModal
  shareTitle: (name: string) => `Share ${name || "list"}`,
  shareInviteText: (listName: string, code: string, url: string) =>
    `Join my "${listName}" list on Lixta with code ${code}: ${url}`,
  shareSheetTitle: (listName: string) => `${listName} list · Lixta`,
  confirmLeaveShared: "Leave this shared list?",
  confirmRemoveMember: (name: string) => `Remove ${name} from this list?`,
  errRemoveMember: "Could not remove member",
  loadingMembers: "Loading members...",
  membersCount: (n: number) => `Members (${n})`,
  youSuffix: " (you)",
  roleOwner: "Owner",
  roleMember: "Member",
  removeTitle: "Remove",
  inviteFamilyTitle: "Invite family or friends",
  newCodeBtn: "New code",
  generateCodeBtn: "Generate code",
  copiedBtn: "Copied",
  copyBtn: "Copy",
  sendInviteBtn: "Send invite (WhatsApp / Link)",
  inviteValidityHint:
    'Valid for 7 days. They just tap "Join" and enter this code.',
  generateInviteFullBtn: "Generate invite code",

  // SettingsModal
  settingsHeading: "Settings",
  languageLabel: "Language",
  languageDesc: "Follows your device language or pick manually",
  langAuto: "Auto",
  groupBySectionsLabel: "Group by supermarket aisles",
  groupBySectionsDesc: "Organize items by store sections",
  themeLabel: (theme: "dark" | "light") =>
    `${theme === "light" ? "Light" : "Dark"} theme`,
  themeDesc: "Switch between dark and high-contrast light look",
  keepAwakeLabel: "Keep screen awake",
  keepAwakeDesc: "Prevents screen lock while shopping in-store",
  changePasswordTitle: "Change password",
  hideLabel: "Hide",
  openLabel: "Open",
  currentPwdPlaceholder: "Current password",
  newPwdPlaceholder: "New password (min. 4 characters)",
  pwdTooShort: "New password must be at least 4 characters.",
  pwdUpdatedOk: "Password updated successfully ✓",
  pwdUpdateErr: "Could not update password",
  updatingBtn: "Updating...",
  saveNewPwdBtn: "Save new password",
  serverSectionLabel: "Raspberry Pi / API Server",
  savedBtn: "Saved ✓",
  saveServerUrlBtn: "Save server URL",
  alexaSectionTitle: "Native Amazon Alexa Skill",
  alexaSectionDesc1: "HTTPS Endpoint:",
  alexaSectionDesc2: "· Account Linking:",
  alexaSectionAnd: "and",
  logoutBtn: "Sign out",
};

const DICTIONARIES = { es, en };

function detectSystemLang(): Lang {
  if (typeof navigator === "undefined") return "es";
  const langs = navigator.languages?.length ? navigator.languages : [navigator.language];
  for (const raw of langs) {
    const lower = (raw || "").toLowerCase();
    if (lower.startsWith("en")) return "en";
    if (lower.startsWith("es")) return "es";
  }
  return "es";
}

interface I18nContextValue {
  lang: Lang;
  langPref: LangPref;
  setLangPref: (pref: LangPref) => void;
  t: typeof es;
  translateCategory: (canonicalCategory: string) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [langPref, setLangPrefState] = useState<LangPref>(() => {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === "es" || saved === "en" || saved === "auto") {
        return saved;
      }
    } catch {
      // ignore
    }
    return "auto";
  });

  const lang: Lang = langPref === "auto" ? detectSystemLang() : langPref;

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  function setLangPref(pref: LangPref) {
    setLangPrefState(pref);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, pref);
    } catch {
      // ignore
    }
  }

  const value = useMemo<I18nContextValue>(
    () => ({
      lang,
      langPref,
      setLangPref,
      t: DICTIONARIES[lang],
      translateCategory: (cat: string) =>
        lang === "en" ? CATEGORY_EN[cat] || cat : cat,
    }),
    [lang, langPref]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error("useI18n must be used within I18nProvider");
  }
  return ctx;
}
