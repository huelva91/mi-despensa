import React from "react";
import { normalizeText } from "../catalog";

export type ProductIconKey =
  | "milk"
  | "eggs"
  | "cheese"
  | "yogurt"
  | "butter"
  | "tomato"
  | "apple"
  | "banana"
  | "orange"
  | "lemon"
  | "berry"
  | "avocado"
  | "potato"
  | "carrot"
  | "onion"
  | "broccoli"
  | "bread"
  | "croissant"
  | "cookie"
  | "chicken"
  | "meat"
  | "fish"
  | "coffee"
  | "tea"
  | "pasta"
  | "rice"
  | "oil"
  | "sauce"
  | "chocolate"
  | "pantry"
  | "water"
  | "juice"
  | "beer"
  | "wine"
  | "pizza"
  | "icecream"
  | "frozen"
  | "detergent"
  | "paper"
  | "cleaning"
  | "shampoo"
  | "toothbrush"
  | "pharmacy"
  | "bag";

const NAME_MATCHERS: Array<[ProductIconKey, string[]]> = [
  ["milk", ["leche", "milk", "lettmelk", "bebida de avena", "bebida de soja", "horchata", "nata", "cream"]],
  ["eggs", ["huevo", "egg"]],
  ["cheese", ["queso", "cheese", "mozzarella", "cheddar", "parmesan", "requeson"]],
  ["yogurt", ["yogur", "yogurt", "yoghurt", "kefir", "flan", "natilla"]],
  ["butter", ["mantequilla", "margarina", "butter", "margarine"]],
  ["sauce", ["tomate frito", "tomate triturado", "tomato sauce", "ketchup", "mayonesa", "mayo", "mostaza", "mustard", "salsa", "sauce", "mermelada", "jam", "miel", "honey", "conserva", "caldo", "soup"]],
  ["tomato", ["tomate", "tomato"]],
  ["apple", ["manzana", "pera", "apple", "pear", "melocoton", "peach", "fruta", "fruit"]],
  ["banana", ["platano", "banana"]],
  ["orange", ["naranja", "mandarina", "orange", "mango", "pina", "pineapple"]],
  ["lemon", ["limon", "lima", "lemon", "lime"]],
  ["berry", ["fresa", "frambuesa", "arandano", "cereza", "uva", "sandia", "melon", "strawberr", "blueberr", "raspberr", "grape", "watermelon", "cherr"]],
  ["avocado", ["aguacate", "avocado", "kiwi"]],
  ["potato", ["patata", "potato", "batata", "boniato"]],
  ["carrot", ["zanahoria", "carrot", "calabaza", "pumpkin"]],
  ["onion", ["cebolla", "ajo", "onion", "garlic", "puerro", "jengibre", "ginger"]],
  ["broccoli", ["brocoli", "lechuga", "espinaca", "ensalada", "pepino", "pimiento", "calabacin", "berenjena", "champinon", "seta", "apio", "coliflor", "verdura", "broccoli", "lettuce", "spinach", "salad", "cucumber", "pepper", "zucchini", "mushroom", "vegetable", "veggie", "celery"]],
  ["croissant", ["croissant", "magdalena", "bizcocho", "bolleria", "muffin", "cake", "pastry", "bagel"]],
  ["cookie", ["galleta", "cookie", "biscuit", "cracker"]],
  ["bread", ["pan", "barra", "baguette", "tostada", "tortilla", "bread", "toast", "bun", "loaf"]],
  ["chicken", ["pollo", "pavo", "chicken", "turkey", "pechuga", "muslo", "alita"]],
  ["fish", ["pescado", "salmon", "merluza", "bacalao", "atun", "gamba", "langostino", "mejillon", "calamar", "fish", "tuna", "cod", "shrimp", "prawn"]],
  ["meat", ["jamon", "ternera", "cerdo", "carne", "filete", "hamburguesa", "salchicha", "bacon", "chorizo", "fuet", "lomo", "beef", "steak", "pork", "meat", "burger", "sausage", "ham"]],
  ["coffee", ["cafe", "coffee", "cacao", "colacao", "cocoa"]],
  ["tea", ["infusion", "te", "tea", "manzanilla", "tila"]],
  ["pasta", ["pasta", "macarron", "espagueti", "fideo", "spaghetti", "noodle", "lasana"]],
  ["rice", ["arroz", "rice", "cereal", "avena", "oat", "harina", "flour", "lenteja", "garbanzo", "alubia", "lentil", "chickpea", "bean"]],
  ["oil", ["aceite", "vinagre", "oil", "vinegar", "aceituna", "olive"]],
  ["chocolate", ["chocolate", "azucar", "sugar", "patatas fritas", "chips", "crisps", "frutos secos", "nuez", "almendra", "peanut", "almond", "nut"]],
  ["water", ["agua", "water", "sparkling"]],
  ["juice", ["zumo", "juice", "refresco", "coca", "cola", "tonica", "soda", "drink", "bebida"]],
  ["wine", ["vino", "wine", "cava", "champagne"]],
  ["beer", ["cerveza", "beer", "sidra"]],
  ["pizza", ["pizza", "croqueta", "empanada"]],
  ["icecream", ["helado", "ice cream"]],
  ["frozen", ["hielo", "congelad", "guisante", "ice", "frozen", "pea"]],
  ["paper", ["papel higienico", "papel de cocina", "servilleta", "toallita", "panal", "toilet paper", "paper towel", "napkin", "tissue", "wipe", "diaper"]],
  ["detergent", ["detergente", "suavizante", "lejia", "lavavajillas", "fregasuelos", "detergent", "laundry", "bleach", "dish soap", "dishwasher"]],
  ["cleaning", ["estropajo", "bayeta", "basura", "limpiacristales", "aluminio", "film", "pila", "sponge", "trash", "garbage", "foil", "batter"]],
  ["toothbrush", ["pasta de dientes", "dentifrico", "cepillo", "toothpaste", "toothbrush"]],
  ["shampoo", ["champu", "gel", "jabon", "desodorante", "crema", "colonia", "cuchilla", "compresa", "tampon", "shampoo", "conditioner", "soap", "body wash", "deodorant", "lotion", "razor"]],
  ["pharmacy", ["ibuprofeno", "paracetamol", "farmacia", "medicina", "pastilla", "tirita", "vitamina", "jarabe", "ibuprofen", "aspirin", "pharmacy", "medicine", "vitamin"]],
];

const CATEGORY_FALLBACK: Record<string, ProductIconKey> = {
  "Frutas y Verduras": "broccoli",
  "Panadería": "bread",
  "Lácteos y Huevos": "milk",
  "Carnes y Pescados": "meat",
  "Despensa": "pantry",
  "Bebidas": "water",
  "Congelados": "frozen",
  "Limpieza y Hogar": "cleaning",
  "Higiene": "shampoo",
  "Otros": "bag",
};

export function resolveProductIconKey(name: string, category?: string): ProductIconKey {
  const norm = ` ${normalizeText(name)} `;
  for (const [key, keywords] of NAME_MATCHERS) {
    for (const kw of keywords) {
      if (kw.includes(" ")) {
        if (norm.includes(kw)) return key;
      } else if (kw.length <= 3) {
        if (new RegExp(`\\b${kw}s?\\b`).test(norm)) return key;
      } else {
        if (norm.includes(kw)) return key;
      }
    }
  }
  if (category && CATEGORY_FALLBACK[category]) {
    return CATEGORY_FALLBACK[category];
  }
  return "bag";
}

function renderSvgBody(key: ProductIconKey): React.ReactNode {
  switch (key) {
    case "milk":
      return (
        <>
          <path d="M16 14h16l3 6v20a3 3 0 0 1-3 3H16a3 3 0 0 1-3-3V20l3-6Z" fill="#e0f2fe" />
          <path d="M13 24h22v10H13z" fill="#38bdf8" />
          <path d="M16 14l2-5h12l2 5H16Z" fill="#bae6fd" />
          <rect x="18" y="6" width="12" height="3.5" rx="1.5" fill="#0284c7" />
          <circle cx="24" cy="29" r="3" fill="#ffffff" />
        </>
      );
    case "eggs":
      return (
        <>
          <path d="M19 11c5 0 9 9 9 16a9 9 0 1 1-18 0c0-7 4-16 9-16Z" fill="#fef3c7" />
          <path d="M30 15c5 0 8.5 8 8.5 14.5a8.5 8.5 0 1 1-17 0C21.5 23 25 15 30 15Z" fill="#fde68a" stroke="#f59e0b" strokeWidth="1.4" />
          <ellipse cx="16" cy="23" rx="2" ry="3.8" fill="#ffffff" opacity="0.8" />
        </>
      );
    case "cheese":
      return (
        <>
          <path d="M8 22 36 12l4 10v14a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V22Z" fill="#facc15" />
          <path d="M8 22h32v14a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V22Z" fill="#eab308" />
          <path d="M8 22 36 12l4 10H8Z" fill="#fde047" />
          <circle cx="17" cy="29" r="3" fill="#ca8a04" />
          <circle cx="28" cy="32" r="2.3" fill="#ca8a04" />
          <circle cx="32" cy="26" r="1.8" fill="#ca8a04" />
        </>
      );
    case "yogurt":
      return (
        <>
          <path d="M13 18h22l-3 21a3 3 0 0 1-3 2.5H19a3 3 0 0 1-3-2.5l-3-21Z" fill="#f8fafc" />
          <path d="M14.2 26h19.6l-1.1 8H15.3l-1.1-8Z" fill="#a855f7" />
          <rect x="11" y="13" width="26" height="5" rx="2.5" fill="#e9d5ff" />
          <circle cx="24" cy="30" r="2.4" fill="#ffffff" />
        </>
      );
    case "butter":
      return (
        <>
          <rect x="8" y="32" width="32" height="5" rx="2.5" fill="#cbd5e1" />
          <rect x="12" y="18" width="24" height="14" rx="3" fill="#fde047" />
          <path d="M12 18h18v14H12z" fill="#facc15" rx="3" />
          <path d="M29 18h7v14h-7z" fill="#fef08a" />
          <line x1="29" y1="18" x2="29" y2="32" stroke="#eab308" strokeWidth="1.5" />
        </>
      );
    case "tomato":
      return (
        <>
          <circle cx="24" cy="27" r="14" fill="#ef4444" />
          <ellipse cx="19" cy="23" rx="3.4" ry="5.2" transform="rotate(-20 19 23)" fill="#fca5a5" opacity="0.55" />
          <path d="M24 14c-3-4-8-3-9-1 4 1 6 3 9 3s5-2 9-3c-1-2-6-3-9 1Z" fill="#22c55e" />
          <path d="M24 9v6" stroke="#15803d" strokeWidth="2.8" strokeLinecap="round" />
        </>
      );
    case "apple":
      return (
        <>
          <path d="M24 16c-5-2-12 1-12 10 0 8 5 14 10 14 1.2 0 1.8-.6 2-.6s.8.6 2 .6c5 0 10-6 10-14 0-9-7-12-12-10Z" fill="#f43f5e" />
          <ellipse cx="18" cy="24" rx="2.6" ry="4.5" transform="rotate(-15 18 24)" fill="#fda4af" opacity="0.55" />
          <path d="M24 15c0-4 2-6 4-7" stroke="#78350f" strokeWidth="2.6" strokeLinecap="round" fill="none" />
          <path d="M25 12c3-3 7-3 8 0-2 3-5 3-8 0Z" fill="#22c55e" />
        </>
      );
    case "banana":
      return (
        <>
          <path d="M12 33c10 5 24-2 26-18 .2-1.5-.8-2.5-2-2-2 10-11 16-22 15-2-.2-3.5 3.8-2 5Z" fill="#facc15" />
          <path d="M14 34c9 3 21-3 24-17" fill="none" stroke="#eab308" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="37" cy="13" r="2" fill="#854d0e" />
        </>
      );
    case "orange":
      return (
        <>
          <circle cx="24" cy="26" r="13.5" fill="#fb923c" />
          <circle cx="24" cy="26" r="11" fill="#f97316" />
          <ellipse cx="19" cy="22" rx="3" ry="4.5" transform="rotate(-22 19 22)" fill="#fed7aa" opacity="0.5" />
          <path d="M24 13c3-4 8-4 9-1-2 3-6 4-9 1Z" fill="#22c55e" />
        </>
      );
    case "lemon":
      return (
        <>
          <ellipse cx="24" cy="25" rx="14" ry="10.5" transform="rotate(-24 24 25)" fill="#fde047" />
          <ellipse cx="21" cy="22" rx="4.5" ry="2.2" transform="rotate(-24 21 22)" fill="#fef9c3" opacity="0.7" />
          <path d="M33 14c3-2 6-1 6 1-2 2-4 2-6-1Z" fill="#22c55e" />
        </>
      );
    case "berry":
      return (
        <>
          <path d="M24 40c-7 0-12-9-12-16 0-6 5-10 12-10s12 4 12 10c0 7-5 16-12 16Z" fill="#e11d48" />
          <path d="M16 14c3 3 5 3 8 1 3 2 5 2 8-1-2-3-5-4-8-2-3-2-6-1-8 2Z" fill="#22c55e" />
          <circle cx="19" cy="23" r="1.2" fill="#fecdd3" />
          <circle cx="24" cy="26" r="1.2" fill="#fecdd3" />
          <circle cx="29" cy="23" r="1.2" fill="#fecdd3" />
          <circle cx="21.5" cy="31" r="1.2" fill="#fecdd3" />
          <circle cx="26.5" cy="31" r="1.2" fill="#fecdd3" />
        </>
      );
    case "avocado":
      return (
        <>
          <path d="M24 8c6 0 12 12 12 20a12 12 0 1 1-24 0c0-8 6-20 12-20Z" fill="#15803d" />
          <path d="M24 12c4.5 0 9 9.5 9 16a9 9 0 1 1-18 0c0-6.5 4.5-16 9-16Z" fill="#bef264" />
          <circle cx="24" cy="29" r="5" fill="#78350f" />
          <circle cx="22.5" cy="27.5" r="1.5" fill="#a16207" />
        </>
      );
    case "potato":
      return (
        <>
          <ellipse cx="21" cy="27" rx="12" ry="9" transform="rotate(-15 21 27)" fill="#d97706" />
          <ellipse cx="30" cy="23" rx="9" ry="7" transform="rotate(15 30 23)" fill="#f59e0b" />
          <circle cx="17" cy="26" r="1.3" fill="#92400e" />
          <circle cx="24" cy="30" r="1.2" fill="#92400e" />
          <circle cx="31" cy="22" r="1.2" fill="#b45309" />
        </>
      );
    case "carrot":
      return (
        <>
          <path d="M31 15c3-4 6-5 8-3-1 3-3 5-6 6" fill="#22c55e" />
          <path d="M28 13c1-4 4-6 6-5-1 3-2 5-4 6" fill="#16a34a" />
          <path d="M12 37c1-6 7-17 15-22 3-2 7 2 5 5-5 8-16 14-20 17Z" fill="#f97316" />
          <path d="M22 21l4 4M18 27l3 3" stroke="#c2410c" strokeWidth="2" strokeLinecap="round" />
        </>
      );
    case "onion":
      return (
        <>
          <path d="M24 10c0 4 12 8 12 18a12 12 0 1 1-24 0c0-10 12-14 12-18Z" fill="#c084fc" />
          <path d="M24 14c0 3 7 6 7 14a7 7 0 1 1-14 0c0-8 7-11 7-14Z" fill="#e9d5ff" opacity="0.55" />
          <path d="M24 7v4" stroke="#22c55e" strokeWidth="2.5" strokeLinecap="round" />
        </>
      );
    case "broccoli":
      return (
        <>
          <path d="M20 26h8l2 14h-12l2-14Z" fill="#86efac" />
          <circle cx="16" cy="21" r="7.5" fill="#16a34a" />
          <circle cx="32" cy="21" r="7.5" fill="#16a34a" />
          <circle cx="24" cy="16" r="8.5" fill="#22c55e" />
          <circle cx="24" cy="23" r="6" fill="#15803d" opacity="0.35" />
        </>
      );
    case "bread":
      return (
        <>
          <rect x="7" y="17" width="34" height="17" rx="8.5" transform="rotate(-14 24 25.5)" fill="#f59e0b" />
          <rect x="9" y="19" width="30" height="13" rx="6.5" transform="rotate(-14 24 25.5)" fill="#fbbf24" />
          <path d="M17 20l4 5M24 18l4 5M31 16l4 5" stroke="#b45309" strokeWidth="2.5" strokeLinecap="round" />
        </>
      );
    case "croissant":
      return (
        <>
          <path d="M9 28c0-9 7-15 15-15s15 6 15 15c0 4-3 6-6 5-3-1-5-3-9-3s-6 2-9 3c-3 1-6-1-6-5Z" fill="#f59e0b" />
          <path d="M17 15c2 4 2 10 0 15M31 15c-2 4-2 10 0 15" stroke="#b45309" strokeWidth="2.2" strokeLinecap="round" fill="none" />
        </>
      );
    case "cookie":
      return (
        <>
          <circle cx="24" cy="24" r="14" fill="#d97706" />
          <circle cx="24" cy="24" r="12" fill="#f59e0b" />
          <circle cx="19" cy="19" r="2.2" fill="#451a03" />
          <circle cx="29" cy="21" r="2" fill="#451a03" />
          <circle cx="22" cy="28" r="2.2" fill="#451a03" />
          <circle cx="30" cy="29" r="1.8" fill="#451a03" />
          <circle cx="16" cy="26" r="1.5" fill="#451a03" />
        </>
      );
    case "chicken":
      return (
        <>
          <path d="M31 31l7 7" stroke="#f8fafc" strokeWidth="5" strokeLinecap="round" />
          <circle cx="39" cy="36" r="2.5" fill="#f8fafc" />
          <circle cx="36" cy="39" r="2.5" fill="#f8fafc" />
          <path d="M11 22c0-7 6-12 13-12 8 0 14 7 11 16-2 6-8 9-14 8-6-1-10-6-10-12Z" fill="#ea580c" />
          <ellipse cx="19" cy="18" rx="4" ry="2.5" transform="rotate(-25 19 18)" fill="#fdba74" opacity="0.55" />
        </>
      );
    case "meat":
      return (
        <>
          <path d="M10 26c0-9 7-15 16-15 8 0 13 5 13 12 0 8-6 14-15 14-8 0-14-4-14-11Z" fill="#e11d48" />
          <path d="M14 26c0-6 5-11 12-11 6 0 9 3.5 9 8.5 0 5.5-4.5 9.5-11 9.5-5.5 0-10-2.5-10-7Z" fill="#fb7185" />
          <circle cx="29" cy="23" r="4" fill="#fff1f2" />
          <circle cx="29" cy="23" r="1.8" fill="#fda4af" />
        </>
      );
    case "fish":
      return (
        <>
          <path d="M34 24l8-7v14l-8-7Z" fill="#0284c7" />
          <path d="M8 24c4-8 14-11 27-2-13 9-23 6-27 2Z" fill="#38bdf8" />
          <circle cx="15" cy="23" r="2" fill="#0c4a6e" />
          <path d="M21 20c2 2 2 6 0 8" stroke="#bae6fd" strokeWidth="2" strokeLinecap="round" fill="none" />
        </>
      );
    case "coffee":
      return (
        <>
          <path d="M11 18h20v14a8 8 0 0 1-8 8h-4a8 8 0 0 1-8-8V18Z" fill="#78350f" />
          <path d="M31 21h4a4 4 0 0 1 0 8h-4" fill="none" stroke="#d97706" strokeWidth="3.2" />
          <path d="M16 12c0-2 2-3 2-5M23 12c0-2 2-3 2-5" stroke="#fbbf24" strokeWidth="2.2" strokeLinecap="round" />
          <rect x="9" y="39" width="24" height="3" rx="1.5" fill="#92400e" />
        </>
      );
    case "tea":
      return (
        <>
          <path d="M11 20h20v11a8 8 0 0 1-8 8h-4a8 8 0 0 1-8-8V20Z" fill="#10b981" />
          <path d="M31 23h4a3.5 3.5 0 0 1 0 7h-4" fill="none" stroke="#34d399" strokeWidth="3" />
          <line x1="21" y1="20" x2="21" y2="27" stroke="#ecfdf5" strokeWidth="1.8" />
          <rect x="18" y="27" width="6" height="6" rx="1.5" fill="#fef08a" />
        </>
      );
    case "pasta":
      return (
        <>
          <path d="M10 24h28a14 14 0 0 1-28 0Z" fill="#f8fafc" />
          <path d="M13 24c2-6 6-9 11-9s9 3 11 9H13Z" fill="#facc15" />
          <circle cx="24" cy="19" r="3.2" fill="#ef4444" />
          <circle cx="19" cy="21" r="2.2" fill="#ef4444" />
          <circle cx="29" cy="21" r="2.2" fill="#ef4444" />
        </>
      );
    case "rice":
      return (
        <>
          <path d="M13 23c2-6 6-9 11-9s9 3 11 9H13Z" fill="#f8fafc" />
          <path d="M9 23h30a15 15 0 0 1-30 0Z" fill="#0ea5e9" />
          <rect x="17" y="36" width="14" height="3" rx="1.5" fill="#0284c7" />
        </>
      );
    case "oil":
      return (
        <>
          <rect x="20" y="7" width="8" height="4" rx="1.5" fill="#78350f" />
          <path d="M21 11h6v5l6 7v14a4 4 0 0 1-4 4H19a4 4 0 0 1-4-4V23l6-7v-5Z" fill="#eab308" />
          <rect x="17" y="25" width="14" height="9" rx="2" fill="#fef9c3" />
          <circle cx="24" cy="29.5" r="2.5" fill="#65a30d" />
        </>
      );
    case "sauce":
      return (
        <>
          <rect x="15" y="10" width="18" height="5" rx="2" fill="#94a3b8" />
          <rect x="13" y="15" width="22" height="25" rx="5" fill="#ef4444" />
          <rect x="15" y="22" width="18" height="10" rx="2" fill="#fef2f2" />
          <circle cx="24" cy="27" r="3" fill="#dc2626" />
        </>
      );
    case "chocolate":
      return (
        <>
          <rect x="13" y="9" width="22" height="30" rx="3.5" fill="#78350f" />
          <rect x="16" y="12" width="7" height="6" rx="1.2" fill="#92400e" />
          <rect x="25" y="12" width="7" height="6" rx="1.2" fill="#92400e" />
          <rect x="16" y="20" width="7" height="6" rx="1.2" fill="#92400e" />
          <rect x="25" y="20" width="7" height="6" rx="1.2" fill="#92400e" />
          <path d="M12 27h24v10a3 3 0 0 1-3 3H15a3 3 0 0 1-3-3V27Z" fill="#f43f5e" />
        </>
      );
    case "pantry":
      return (
        <>
          <rect x="15" y="10" width="18" height="5" rx="2" fill="#f59e0b" />
          <rect x="13" y="15" width="22" height="25" rx="5" fill="#fef3c7" />
          <rect x="15" y="22" width="18" height="10" rx="2" fill="#f59e0b" />
          <circle cx="24" cy="27" r="2.5" fill="#ffffff" />
        </>
      );
    case "water":
      return (
        <>
          <rect x="19" y="7" width="10" height="4" rx="1.5" fill="#0284c7" />
          <path d="M20 11h8l3 6v21a3 3 0 0 1-3 3h-8a3 3 0 0 1-3-3V17l3-6Z" fill="#bae6fd" />
          <rect x="17" y="23" width="14" height="9" fill="#0ea5e9" />
          <path d="M24 25c2 2.5 2.5 4 0 5.5-2.5-1.5-2-3 0-5.5Z" fill="#ffffff" />
        </>
      );
    case "juice":
      return (
        <>
          <path d="M15 16h18l-2 24a2.5 2.5 0 0 1-2.5 2H19.5a2.5 2.5 0 0 1-2.5-2l-2-24Z" fill="#fb923c" />
          <path d="M16 16h16v6H16z" fill="#fed7aa" />
          <path d="M26 16l3-8h4" fill="none" stroke="#ef4444" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );
    case "beer":
      return (
        <>
          <rect x="12" y="16" width="18" height="24" rx="3.5" fill="#f59e0b" />
          <path d="M30 20h4a4 4 0 0 1 0 8h-4" fill="none" stroke="#fbbf24" strokeWidth="3.2" />
          <circle cx="16" cy="14" r="4.5" fill="#fefce8" />
          <circle cx="22" cy="13" r="5" fill="#fefce8" />
          <circle cx="27" cy="15" r="4" fill="#fefce8" />
        </>
      );
    case "wine":
      return (
        <>
          <rect x="21" y="6" width="6" height="5" rx="1.2" fill="#f43f5e" />
          <path d="M21 11h6v7l4 5v15a3 3 0 0 1-3 3h-8a3 3 0 0 1-3-3V23l4-5v-7Z" fill="#881337" />
          <rect x="18" y="25" width="12" height="9" rx="1.5" fill="#fecdd3" />
        </>
      );
    case "pizza":
      return (
        <>
          <path d="M24 9 39 36c-10 4-20 4-30 0L24 9Z" fill="#facc15" />
          <path d="M9 36c10 4 20 4 30 0l-2-4c-8 3-18 3-26 0l-2 4Z" fill="#d97706" />
          <circle cx="24" cy="21" r="2.6" fill="#ef4444" />
          <circle cx="19" cy="29" r="2.6" fill="#ef4444" />
          <circle cx="29" cy="29" r="2.6" fill="#ef4444" />
        </>
      );
    case "icecream":
      return (
        <>
          <path d="M17 24h14l-7 17-7-17Z" fill="#f59e0b" />
          <circle cx="19" cy="19" r="6" fill="#f472b6" />
          <circle cx="29" cy="19" r="6" fill="#fef08a" />
          <circle cx="24" cy="14" r="6" fill="#ffffff" />
        </>
      );
    case "frozen":
      return (
        <>
          <rect x="11" y="11" width="26" height="26" rx="7" fill="#38bdf8" opacity="0.22" />
          <path d="M24 12v24M12 24h24M15.5 15.5l17 17M32.5 15.5l-17 17" stroke="#38bdf8" strokeWidth="3" strokeLinecap="round" />
          <circle cx="24" cy="24" r="3.5" fill="#e0f2fe" />
        </>
      );
    case "detergent":
      return (
        <>
          <rect x="19" y="7" width="10" height="5" rx="2" fill="#0ea5e9" />
          <path d="M15 15a4 4 0 0 1 4-3h12a6 6 0 0 1 6 6v18a4 4 0 0 1-4 4H15a4 4 0 0 1-4-4V19a4 4 0 0 1 4-4Z" fill="#38bdf8" />
          <rect x="28" y="17" width="5" height="9" rx="2.5" fill="#0c4a6e" opacity="0.35" />
          <circle cx="20" cy="28" r="4.5" fill="#ffffff" opacity="0.85" />
        </>
      );
    case "paper":
      return (
        <>
          <rect x="11" y="14" width="22" height="20" rx="4" fill="#f1f5f9" />
          <ellipse cx="22" cy="14" rx="11" ry="4" fill="#e2e8f0" />
          <ellipse cx="22" cy="14" rx="4" ry="1.6" fill="#94a3b8" />
          <path d="M33 20h5v16a3 3 0 0 1-3 3h-2V20Z" fill="#cbd5e1" />
        </>
      );
    case "cleaning":
      return (
        <>
          <rect x="10" y="18" width="28" height="17" rx="5" fill="#facc15" />
          <rect x="10" y="30" width="28" height="5" rx="2.5" fill="#16a34a" />
          <circle cx="17" cy="23" r="1.5" fill="#ca8a04" />
          <circle cx="25" cy="25" r="1.8" fill="#ca8a04" />
          <circle cx="31" cy="22" r="1.4" fill="#ca8a04" />
          <circle cx="34" cy="12" r="3" fill="#7dd3fc" />
          <circle cx="28" cy="10" r="2" fill="#bae6fd" />
        </>
      );
    case "shampoo":
      return (
        <>
          <path d="M24 8h8M24 8v5" stroke="#a855f7" strokeWidth="3" strokeLinecap="round" />
          <rect x="15" y="13" width="18" height="27" rx="6" fill="#c084fc" />
          <rect x="18" y="21" width="12" height="10" rx="2.5" fill="#faf5ff" />
          <circle cx="24" cy="26" r="2.5" fill="#9333ea" />
        </>
      );
    case "toothbrush":
      return (
        <>
          <rect x="9" y="24" width="30" height="5.5" rx="2.75" fill="#38bdf8" />
          <rect x="27" y="17" width="11" height="7" rx="2" fill="#f8fafc" />
          <path d="M27 17c3-4 8-4 11 0H27Z" fill="#34d399" />
        </>
      );
    case "pharmacy":
      return (
        <>
          <g transform="rotate(-35 24 24)">
            <rect x="12" y="16" width="24" height="16" rx="8" fill="#f8fafc" />
            <path d="M24 16h4a8 8 0 0 1 0 16h-4V16Z" fill="#ef4444" />
          </g>
        </>
      );
    case "bag":
    default:
      return (
        <>
          <path d="M18 17v-3a6 6 0 0 1 12 0v3" fill="none" stroke="#34d399" strokeWidth="3" strokeLinecap="round" />
          <rect x="11" y="16" width="26" height="24" rx="5" fill="#10b981" />
          <path d="M11 21h26v4H11z" fill="#059669" opacity="0.35" />
          <path d="M19 28l3.5 3.5L29.5 24" fill="none" stroke="#ecfdf5" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );
  }
}

interface ProductIconProps {
  name: string;
  category?: string;
  className?: string;
}

export function ProductIcon({ name, category, className = "w-11 h-11" }: ProductIconProps) {
  const key = resolveProductIconKey(name, category);
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 48 48"
      className={`${className} shrink-0`}
      aria-hidden="true"
    >
      {renderSvgBody(key)}
    </svg>
  );
}

/**
 * Icono vectorial limpio para listas (reemplaza 🛒, 💊, 🏪, etc.)
 */
export function ListBadgeIcon({
  icon,
  name = "",
  className = "w-6 h-6",
}: {
  icon?: string;
  name?: string;
  className?: string;
}) {
  const norm = normalizeText(name);
  let key: ProductIconKey = "bag";
  if (icon === "💊" || norm.includes("farmacia") || norm.includes("pharmacy")) {
    key = "pharmacy";
  } else if (icon === "🥬" || norm.includes("fruta") || norm.includes("verdura")) {
    key = "broccoli";
  } else if (icon === "🥩" || norm.includes("carne") || norm.includes("barbacoa")) {
    key = "meat";
  } else if (icon === "🏠" || norm.includes("casa") || norm.includes("hogar")) {
    key = "cleaning";
  } else if (icon === "🍳" || norm.includes("tortilla") || norm.includes("desayuno")) {
    key = "eggs";
  } else if (icon === "🍝" || norm.includes("pasta")) {
    key = "pasta";
  } else if (icon === "🥗" || norm.includes("ensalada")) {
    key = "broccoli";
  } else if (icon === "☕" || norm.includes("cafe")) {
    key = "coffee";
  }

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 48 48"
      className={`${className} shrink-0`}
      aria-hidden="true"
    >
      {renderSvgBody(key)}
    </svg>
  );
}
