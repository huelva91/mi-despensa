import type { ShoppingItem } from "./types";

export interface CatalogEntry {
  name: string;
  category: string;
  icon: string;
  isCustom?: boolean;
  alreadyPending?: boolean;
}

const CUSTOM_CATALOG_KEY = "mi_despensa_custom_products";

export function normalizeText(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "");
}

export const SPANISH_CATALOG: CatalogEntry[] = [
  // Frutas y Verduras
  { name: "Aguacate", category: "Frutas y Verduras", icon: "🥑" },
  { name: "Ajo", category: "Frutas y Verduras", icon: "🧄" },
  { name: "Apio", category: "Frutas y Verduras", icon: "🥬" },
  { name: "Arándanos", category: "Frutas y Verduras", icon: "🫐" },
  { name: "Berenjena", category: "Frutas y Verduras", icon: "🍆" },
  { name: "Brócoli", category: "Frutas y Verduras", icon: "🥦" },
  { name: "Calabacín", category: "Frutas y Verduras", icon: "🥒" },
  { name: "Calabaza", category: "Frutas y Verduras", icon: "🎃" },
  { name: "Cebolla", category: "Frutas y Verduras", icon: "🧅" },
  { name: "Cebolla morada", category: "Frutas y Verduras", icon: "🧅" },
  { name: "Cerezas", category: "Frutas y Verduras", icon: "🍒" },
  { name: "Champiñones", category: "Frutas y Verduras", icon: "🍄" },
  { name: "Cilantro", category: "Frutas y Verduras", icon: "🌿" },
  { name: "Coliflor", category: "Frutas y Verduras", icon: "🥦" },
  { name: "Ensalada", category: "Frutas y Verduras", icon: "🥗" },
  { name: "Espárragos", category: "Frutas y Verduras", icon: "🥬" },
  { name: "Espinacas", category: "Frutas y Verduras", icon: "🥬" },
  { name: "Frambuesas", category: "Frutas y Verduras", icon: "🍓" },
  { name: "Fresas", category: "Frutas y Verduras", icon: "🍓" },
  { name: "Jengibre", category: "Frutas y Verduras", icon: "🫚" },
  { name: "Judías verdes", category: "Frutas y Verduras", icon: "🫛" },
  { name: "Kiwi", category: "Frutas y Verduras", icon: "🥝" },
  { name: "Lechuga", category: "Frutas y Verduras", icon: "🥬" },
  { name: "Lima", category: "Frutas y Verduras", icon: "🍋" },
  { name: "Limones", category: "Frutas y Verduras", icon: "🍋" },
  { name: "Mandarinas", category: "Frutas y Verduras", icon: "🍊" },
  { name: "Mango", category: "Frutas y Verduras", icon: "🥭" },
  { name: "Manzanas", category: "Frutas y Verduras", icon: "🍎" },
  { name: "Melocotones", category: "Frutas y Verduras", icon: "🍑" },
  { name: "Melón", category: "Frutas y Verduras", icon: "🍈" },
  { name: "Naranjas", category: "Frutas y Verduras", icon: "🍊" },
  { name: "Patatas", category: "Frutas y Verduras", icon: "🥔" },
  { name: "Pepino", category: "Frutas y Verduras", icon: "🥒" },
  { name: "Peras", category: "Frutas y Verduras", icon: "🍐" },
  { name: "Perejil", category: "Frutas y Verduras", icon: "🌿" },
  { name: "Pimiento rojo", category: "Frutas y Verduras", icon: "🫑" },
  { name: "Pimiento verde", category: "Frutas y Verduras", icon: "🫑" },
  { name: "Piña", category: "Frutas y Verduras", icon: "🍍" },
  { name: "Plátanos", category: "Frutas y Verduras", icon: "🍌" },
  { name: "Puerro", category: "Frutas y Verduras", icon: "🥬" },
  { name: "Rúcula", category: "Frutas y Verduras", icon: "🥬" },
  { name: "Sandía", category: "Frutas y Verduras", icon: "🍉" },
  { name: "Setas", category: "Frutas y Verduras", icon: "🍄" },
  { name: "Tomate cherry", category: "Frutas y Verduras", icon: "🍅" },
  { name: "Tomates", category: "Frutas y Verduras", icon: "🍅" },
  { name: "Uvas", category: "Frutas y Verduras", icon: "🍇" },
  { name: "Zanahorias", category: "Frutas y Verduras", icon: "🥕" },

  // Panadería
  { name: "Baguette", category: "Panadería", icon: "🥖" },
  { name: "Bizcocho", category: "Panadería", icon: "🍰" },
  { name: "Croissants", category: "Panadería", icon: "🥐" },
  { name: "Galletas", category: "Panadería", icon: "🍪" },
  { name: "Magdalenas", category: "Panadería", icon: "🧁" },
  { name: "Pan", category: "Panadería", icon: "🥖" },
  { name: "Pan de molde", category: "Panadería", icon: "🍞" },
  { name: "Pan integral", category: "Panadería", icon: "🥖" },
  { name: "Pan rallado", category: "Panadería", icon: "🍞" },
  { name: "Picos de pan", category: "Panadería", icon: "🥖" },
  { name: "Tortillas de trigo", category: "Panadería", icon: "🫓" },
  { name: "Tostadas", category: "Panadería", icon: "🍞" },

  // Lácteos y Huevos
  { name: "Bebida de avena", category: "Lácteos y Huevos", icon: "🥛" },
  { name: "Flan", category: "Lácteos y Huevos", icon: "🍮" },
  { name: "Huevos", category: "Lácteos y Huevos", icon: "🥚" },
  { name: "Kéfir", category: "Lácteos y Huevos", icon: "🥛" },
  { name: "Leche", category: "Lácteos y Huevos", icon: "🥛" },
  { name: "Leche desnatada", category: "Lácteos y Huevos", icon: "🥛" },
  { name: "Leche entera", category: "Lácteos y Huevos", icon: "🥛" },
  { name: "Leche semidesnatada", category: "Lácteos y Huevos", icon: "🥛" },
  { name: "Leche sin lactosa", category: "Lácteos y Huevos", icon: "🥛" },
  { name: "Mantequilla", category: "Lácteos y Huevos", icon: "🧈" },
  { name: "Margarina", category: "Lácteos y Huevos", icon: "🧈" },
  { name: "Mozzarella", category: "Lácteos y Huevos", icon: "🧀" },
  { name: "Nata para cocinar", category: "Lácteos y Huevos", icon: "🥛" },
  { name: "Natillas", category: "Lácteos y Huevos", icon: "🍮" },
  { name: "Queso", category: "Lácteos y Huevos", icon: "🧀" },
  { name: "Queso curado", category: "Lácteos y Huevos", icon: "🧀" },
  { name: "Queso fresco", category: "Lácteos y Huevos", icon: "🧀" },
  { name: "Queso rallado", category: "Lácteos y Huevos", icon: "🧀" },
  { name: "Yogur griego", category: "Lácteos y Huevos", icon: "🥣" },
  { name: "Yogures", category: "Lácteos y Huevos", icon: "🥣" },
  { name: "Yogures naturales", category: "Lácteos y Huevos", icon: "🥣" },

  // Carnes y Pescados
  { name: "Atún", category: "Carnes y Pescados", icon: "🐟" },
  { name: "Bacalao", category: "Carnes y Pescados", icon: "🐟" },
  { name: "Bacon", category: "Carnes y Pescados", icon: "🥓" },
  { name: "Carne picada", category: "Carnes y Pescados", icon: "🥩" },
  { name: "Chorizo", category: "Carnes y Pescados", icon: "🥩" },
  { name: "Filetes de pollo", category: "Carnes y Pescados", icon: "🍗" },
  { name: "Filetes de ternera", category: "Carnes y Pescados", icon: "🥩" },
  { name: "Fuet", category: "Carnes y Pescados", icon: "🥩" },
  { name: "Gambas", category: "Carnes y Pescados", icon: "🦐" },
  { name: "Hamburguesas", category: "Carnes y Pescados", icon: "🍔" },
  { name: "Jamón cocido", category: "Carnes y Pescados", icon: "🥓" },
  { name: "Jamón serrano", category: "Carnes y Pescados", icon: "🥓" },
  { name: "Langostinos", category: "Carnes y Pescados", icon: "🦐" },
  { name: "Lomo embuchado", category: "Carnes y Pescados", icon: "🥩" },
  { name: "Mejillones", category: "Carnes y Pescados", icon: "🦪" },
  { name: "Merluza", category: "Carnes y Pescados", icon: "🐟" },
  { name: "Pavo", category: "Carnes y Pescados", icon: "🍗" },
  { name: "Pechuga de pavo", category: "Carnes y Pescados", icon: "🍗" },
  { name: "Pechuga de pollo", category: "Carnes y Pescados", icon: "🍗" },
  { name: "Pescado", category: "Carnes y Pescados", icon: "🐟" },
  { name: "Pollo", category: "Carnes y Pescados", icon: "🍗" },
  { name: "Salchichas", category: "Carnes y Pescados", icon: "🌭" },
  { name: "Salmón", category: "Carnes y Pescados", icon: "🐟" },
  { name: "Salmón ahumado", category: "Carnes y Pescados", icon: "🐟" },
  { name: "Ternera", category: "Carnes y Pescados", icon: "🥩" },

  // Despensa
  { name: "Aceite de girasol", category: "Despensa", icon: "🫒" },
  { name: "Aceite de oliva", category: "Despensa", icon: "🫒" },
  { name: "Aceitunas", category: "Despensa", icon: "🫒" },
  { name: "Almendras", category: "Despensa", icon: "🥜" },
  { name: "Alubias", category: "Despensa", icon: "🫘" },
  { name: "Arroz", category: "Despensa", icon: "🍚" },
  { name: "Avena", category: "Despensa", icon: "🥣" },
  { name: "Azúcar", category: "Despensa", icon: "🍬" },
  { name: "Cacao", category: "Despensa", icon: "🍫" },
  { name: "Café", category: "Despensa", icon: "☕" },
  { name: "Café en cápsulas", category: "Despensa", icon: "☕" },
  { name: "Caldo de pollo", category: "Despensa", icon: "🥫" },
  { name: "Cereales", category: "Despensa", icon: "🥣" },
  { name: "Chocolate", category: "Despensa", icon: "🍫" },
  { name: "ColaCao", category: "Despensa", icon: "🍫" },
  { name: "Espaguetis", category: "Despensa", icon: "🍝" },
  { name: "Fideos", category: "Despensa", icon: "🍜" },
  { name: "Frutos secos", category: "Despensa", icon: "🥜" },
  { name: "Garbanzos", category: "Despensa", icon: "🫘" },
  { name: "Harina", category: "Despensa", icon: "🌾" },
  { name: "Infusiones", category: "Despensa", icon: "🫖" },
  { name: "Ketchup", category: "Despensa", icon: "🥫" },
  { name: "Lentejas", category: "Despensa", icon: "🫘" },
  { name: "Levadura", category: "Despensa", icon: "🧁" },
  { name: "Macarrones", category: "Despensa", icon: "🍝" },
  { name: "Maíz dulce", category: "Despensa", icon: "🌽" },
  { name: "Mayonesa", category: "Despensa", icon: "🥫" },
  { name: "Mermelada", category: "Despensa", icon: "🍓" },
  { name: "Miel", category: "Despensa", icon: "🍯" },
  { name: "Nueces", category: "Despensa", icon: "🥜" },
  { name: "Orégano", category: "Despensa", icon: "🌿" },
  { name: "Pasta", category: "Despensa", icon: "🍝" },
  { name: "Patatas fritas", category: "Despensa", icon: "🍟" },
  { name: "Pimienta negra", category: "Despensa", icon: "🧂" },
  { name: "Sal", category: "Despensa", icon: "🧂" },
  { name: "Salsa de soja", category: "Despensa", icon: "🥫" },
  { name: "Té", category: "Despensa", icon: "🫖" },
  { name: "Tomate frito", category: "Despensa", icon: "🥫" },
  { name: "Tomate triturado", category: "Despensa", icon: "🥫" },
  { name: "Vinagre", category: "Despensa", icon: "🍾" },

  // Bebidas
  { name: "Agua", category: "Bebidas", icon: "💧" },
  { name: "Agua con gas", category: "Bebidas", icon: "💧" },
  { name: "Cerveza", category: "Bebidas", icon: "🍺" },
  { name: "Coca-Cola", category: "Bebidas", icon: "🥤" },
  { name: "Horchata", category: "Bebidas", icon: "🥛" },
  { name: "Refrescos", category: "Bebidas", icon: "🥤" },
  { name: "Tónica", category: "Bebidas", icon: "🥤" },
  { name: "Vino blanco", category: "Bebidas", icon: "🍷" },
  { name: "Vino tinto", category: "Bebidas", icon: "🍷" },
  { name: "Zumo de naranja", category: "Bebidas", icon: "🧃" },

  // Congelados
  { name: "Croquetas", category: "Congelados", icon: "🥟" },
  { name: "Guisantes", category: "Congelados", icon: "🫛" },
  { name: "Helado", category: "Congelados", icon: "🍨" },
  { name: "Hielo", category: "Congelados", icon: "🧊" },
  { name: "Pizza", category: "Congelados", icon: "🍕" },
  { name: "Verduras congeladas", category: "Congelados", icon: "🧊" },

  // Limpieza y Hogar
  { name: "Bayetas", category: "Limpieza y Hogar", icon: "🧽" },
  { name: "Bolsas de basura", category: "Limpieza y Hogar", icon: "🗑️" },
  { name: "Detergente", category: "Limpieza y Hogar", icon: "🧺" },
  { name: "Estropajos", category: "Limpieza y Hogar", icon: "🧽" },
  { name: "Film transparente", category: "Limpieza y Hogar", icon: "📦" },
  { name: "Fregasuelos", category: "Limpieza y Hogar", icon: "🧹" },
  { name: "Lavavajillas", category: "Limpieza y Hogar", icon: "🍽️" },
  { name: "Lejía", category: "Limpieza y Hogar", icon: "🧴" },
  { name: "Limpiacristales", category: "Limpieza y Hogar", icon: "🪟" },
  { name: "Papel de aluminio", category: "Limpieza y Hogar", icon: "📦" },
  { name: "Papel de cocina", category: "Limpieza y Hogar", icon: "🧻" },
  { name: "Papel higiénico", category: "Limpieza y Hogar", icon: "🧻" },
  { name: "Pastillas lavavajillas", category: "Limpieza y Hogar", icon: "🍽️" },
  { name: "Pilas", category: "Limpieza y Hogar", icon: "🔋" },
  { name: "Servilletas", category: "Limpieza y Hogar", icon: "🧻" },
  { name: "Suavizante", category: "Limpieza y Hogar", icon: "🧺" },

  // Higiene
  { name: "Cepillo de dientes", category: "Higiene", icon: "🪥" },
  { name: "Champú", category: "Higiene", icon: "🧴" },
  { name: "Colonia", category: "Higiene", icon: "🧴" },
  { name: "Compresas", category: "Higiene", icon: "🩹" },
  { name: "Crema hidratante", category: "Higiene", icon: "🧴" },
  { name: "Cuchillas de afeitar", category: "Higiene", icon: "🪒" },
  { name: "Desodorante", category: "Higiene", icon: "🧴" },
  { name: "Gel de ducha", category: "Higiene", icon: "🧼" },
  { name: "Jabón de manos", category: "Higiene", icon: "🧼" },
  { name: "Pañales", category: "Higiene", icon: "👶" },
  { name: "Pasta de dientes", category: "Higiene", icon: "🪥" },
  { name: "Toallitas", category: "Higiene", icon: "🧻" },
];

export const ENGLISH_CATALOG: CatalogEntry[] = [
  // Produce
  { name: "Apples", category: "Frutas y Verduras", icon: "🍎" },
  { name: "Avocados", category: "Frutas y Verduras", icon: "🥑" },
  { name: "Bananas", category: "Frutas y Verduras", icon: "🍌" },
  { name: "Bell peppers", category: "Frutas y Verduras", icon: "🫑" },
  { name: "Blueberries", category: "Frutas y Verduras", icon: "🫐" },
  { name: "Broccoli", category: "Frutas y Verduras", icon: "🥦" },
  { name: "Carrots", category: "Frutas y Verduras", icon: "🥕" },
  { name: "Celery", category: "Frutas y Verduras", icon: "🥬" },
  { name: "Cherries", category: "Frutas y Verduras", icon: "🍒" },
  { name: "Cucumber", category: "Frutas y Verduras", icon: "🥒" },
  { name: "Eggplant", category: "Frutas y Verduras", icon: "🍆" },
  { name: "Garlic", category: "Frutas y Verduras", icon: "🧄" },
  { name: "Ginger", category: "Frutas y Verduras", icon: "🫚" },
  { name: "Grapes", category: "Frutas y Verduras", icon: "🍇" },
  { name: "Lemons", category: "Frutas y Verduras", icon: "🍋" },
  { name: "Lettuce", category: "Frutas y Verduras", icon: "🥬" },
  { name: "Limes", category: "Frutas y Verduras", icon: "🍋" },
  { name: "Mango", category: "Frutas y Verduras", icon: "🥭" },
  { name: "Mushrooms", category: "Frutas y Verduras", icon: "🍄" },
  { name: "Onions", category: "Frutas y Verduras", icon: "🧅" },
  { name: "Oranges", category: "Frutas y Verduras", icon: "🍊" },
  { name: "Peaches", category: "Frutas y Verduras", icon: "🍑" },
  { name: "Pears", category: "Frutas y Verduras", icon: "🍐" },
  { name: "Pineapple", category: "Frutas y Verduras", icon: "🍍" },
  { name: "Potatoes", category: "Frutas y Verduras", icon: "🥔" },
  { name: "Raspberries", category: "Frutas y Verduras", icon: "🍓" },
  { name: "Salad mix", category: "Frutas y Verduras", icon: "🥗" },
  { name: "Spinach", category: "Frutas y Verduras", icon: "🥬" },
  { name: "Strawberries", category: "Frutas y Verduras", icon: "🍓" },
  { name: "Tomatoes", category: "Frutas y Verduras", icon: "🍅" },
  { name: "Watermelon", category: "Frutas y Verduras", icon: "🍉" },
  { name: "Zucchini", category: "Frutas y Verduras", icon: "🥒" },
  // Bakery
  { name: "Bagels", category: "Panadería", icon: "🥯" },
  { name: "Baguette", category: "Panadería", icon: "🥖" },
  { name: "Bread", category: "Panadería", icon: "🥖" },
  { name: "Burger buns", category: "Panadería", icon: "🍔" },
  { name: "Cookies", category: "Panadería", icon: "🍪" },
  { name: "Croissants", category: "Panadería", icon: "🥐" },
  { name: "Muffins", category: "Panadería", icon: "🧁" },
  { name: "Sliced bread", category: "Panadería", icon: "🍞" },
  { name: "Tortillas", category: "Panadería", icon: "🫓" },
  { name: "Whole wheat bread", category: "Panadería", icon: "🍞" },
  // Dairy & Eggs
  { name: "Almond milk", category: "Lácteos y Huevos", icon: "🥛" },
  { name: "Butter", category: "Lácteos y Huevos", icon: "🧈" },
  { name: "Cheddar cheese", category: "Lácteos y Huevos", icon: "🧀" },
  { name: "Cheese", category: "Lácteos y Huevos", icon: "🧀" },
  { name: "Cream cheese", category: "Lácteos y Huevos", icon: "🧀" },
  { name: "Eggs", category: "Lácteos y Huevos", icon: "🥚" },
  { name: "Greek yogurt", category: "Lácteos y Huevos", icon: "🥣" },
  { name: "Heavy cream", category: "Lácteos y Huevos", icon: "🥛" },
  { name: "Milk", category: "Lácteos y Huevos", icon: "🥛" },
  { name: "Mozzarella", category: "Lácteos y Huevos", icon: "🧀" },
  { name: "Oat milk", category: "Lácteos y Huevos", icon: "🥛" },
  { name: "Parmesan", category: "Lácteos y Huevos", icon: "🧀" },
  { name: "Skim milk", category: "Lácteos y Huevos", icon: "🥛" },
  { name: "Yogurt", category: "Lácteos y Huevos", icon: "🥣" },
  // Meat & Fish
  { name: "Bacon", category: "Carnes y Pescados", icon: "🥓" },
  { name: "Beef steak", category: "Carnes y Pescados", icon: "🥩" },
  { name: "Chicken breast", category: "Carnes y Pescados", icon: "🍗" },
  { name: "Chicken thighs", category: "Carnes y Pescados", icon: "🍗" },
  { name: "Ground beef", category: "Carnes y Pescados", icon: "🥩" },
  { name: "Ham", category: "Carnes y Pescados", icon: "🥓" },
  { name: "Pork chops", category: "Carnes y Pescados", icon: "🥩" },
  { name: "Salmon", category: "Carnes y Pescados", icon: "🐟" },
  { name: "Sausages", category: "Carnes y Pescados", icon: "🌭" },
  { name: "Shrimp", category: "Carnes y Pescados", icon: "🦐" },
  { name: "Tuna", category: "Carnes y Pescados", icon: "🐟" },
  { name: "Turkey", category: "Carnes y Pescados", icon: "🍗" },
  // Pantry
  { name: "Almonds", category: "Despensa", icon: "🥜" },
  { name: "Beans", category: "Despensa", icon: "🫘" },
  { name: "Black pepper", category: "Despensa", icon: "🧂" },
  { name: "Cereal", category: "Despensa", icon: "🥣" },
  { name: "Chickpeas", category: "Despensa", icon: "🫘" },
  { name: "Chocolate", category: "Despensa", icon: "🍫" },
  { name: "Coffee", category: "Despensa", icon: "☕" },
  { name: "Flour", category: "Despensa", icon: "🌾" },
  { name: "Honey", category: "Despensa", icon: "🍯" },
  { name: "Jam", category: "Despensa", icon: "🍓" },
  { name: "Ketchup", category: "Despensa", icon: "🥫" },
  { name: "Lentils", category: "Despensa", icon: "🫘" },
  { name: "Mayonnaise", category: "Despensa", icon: "🥫" },
  { name: "Mustard", category: "Despensa", icon: "🥫" },
  { name: "Oats", category: "Despensa", icon: "🥣" },
  { name: "Olive oil", category: "Despensa", icon: "🫒" },
  { name: "Olives", category: "Despensa", icon: "🫒" },
  { name: "Pasta", category: "Despensa", icon: "🍝" },
  { name: "Peanut butter", category: "Despensa", icon: "🥜" },
  { name: "Potato chips", category: "Despensa", icon: "🍟" },
  { name: "Rice", category: "Despensa", icon: "🍚" },
  { name: "Salt", category: "Despensa", icon: "🧂" },
  { name: "Soy sauce", category: "Despensa", icon: "🥫" },
  { name: "Spaghetti", category: "Despensa", icon: "🍝" },
  { name: "Sugar", category: "Despensa", icon: "🍬" },
  { name: "Tea", category: "Despensa", icon: "🫖" },
  { name: "Tomato sauce", category: "Despensa", icon: "🥫" },
  { name: "Vinegar", category: "Despensa", icon: "🍾" },
  // Drinks
  { name: "Apple juice", category: "Bebidas", icon: "🧃" },
  { name: "Beer", category: "Bebidas", icon: "🍺" },
  { name: "Coca-Cola", category: "Bebidas", icon: "🥤" },
  { name: "Orange juice", category: "Bebidas", icon: "🧃" },
  { name: "Red wine", category: "Bebidas", icon: "🍷" },
  { name: "Sparkling water", category: "Bebidas", icon: "💧" },
  { name: "Water", category: "Bebidas", icon: "💧" },
  { name: "White wine", category: "Bebidas", icon: "🍷" },
  // Frozen
  { name: "Frozen peas", category: "Congelados", icon: "🫛" },
  { name: "Frozen pizza", category: "Congelados", icon: "🍕" },
  { name: "Frozen vegetables", category: "Congelados", icon: "🥦" },
  { name: "Ice", category: "Congelados", icon: "🧊" },
  { name: "Ice cream", category: "Congelados", icon: "🍨" },
  // Cleaning & Home
  { name: "Aluminum foil", category: "Limpieza y Hogar", icon: "📦" },
  { name: "Batteries", category: "Limpieza y Hogar", icon: "🔋" },
  { name: "Bleach", category: "Limpieza y Hogar", icon: "🧴" },
  { name: "Dish soap", category: "Limpieza y Hogar", icon: "🍽️" },
  { name: "Dishwasher pods", category: "Limpieza y Hogar", icon: "🍽️" },
  { name: "Laundry detergent", category: "Limpieza y Hogar", icon: "🧺" },
  { name: "Napkins", category: "Limpieza y Hogar", icon: "🧻" },
  { name: "Paper towels", category: "Limpieza y Hogar", icon: "🧻" },
  { name: "Sponges", category: "Limpieza y Hogar", icon: "🧽" },
  { name: "Toilet paper", category: "Limpieza y Hogar", icon: "🧻" },
  { name: "Trash bags", category: "Limpieza y Hogar", icon: "🗑️" },
  // Personal Care
  { name: "Body wash", category: "Higiene", icon: "🧼" },
  { name: "Conditioner", category: "Higiene", icon: "🧴" },
  { name: "Deodorant", category: "Higiene", icon: "🧴" },
  { name: "Diapers", category: "Higiene", icon: "👶" },
  { name: "Hand soap", category: "Higiene", icon: "🧼" },
  { name: "Razors", category: "Higiene", icon: "🪒" },
  { name: "Shampoo", category: "Higiene", icon: "🧴" },
  { name: "Tissues", category: "Higiene", icon: "🧻" },
  { name: "Toothbrush", category: "Higiene", icon: "🪥" },
  { name: "Toothpaste", category: "Higiene", icon: "🪥" },
];

const ALL_BUILT_IN_CATALOG: CatalogEntry[] = [...SPANISH_CATALOG, ...ENGLISH_CATALOG];

export function loadCustomCatalog(): CatalogEntry[] {
  try {
    const raw = localStorage.getItem(CUSTOM_CATALOG_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function rememberCustomProduct(item: {
  name: string;
  category?: string;
  icon?: string;
}): void {
  const norm = normalizeText(item.name);
  if (!norm) return;
  if (ALL_BUILT_IN_CATALOG.some((c) => normalizeText(c.name) === norm)) {
    return;
  }
  const existing = loadCustomCatalog();
  if (existing.some((c) => normalizeText(c.name) === norm)) {
    return;
  }
  const updated: CatalogEntry[] = [
    {
      name: item.name.trim(),
      category: item.category || "Otros",
      icon: item.icon || "🛍️",
      isCustom: true,
    },
    ...existing,
  ].slice(0, 200);
  try {
    localStorage.setItem(CUSTOM_CATALOG_KEY, JSON.stringify(updated));
  } catch {
    // ignore storage quota errors
  }
}

export interface PredictiveResult {
  suggestions: CatalogEntry[];
  hasExactMatch: boolean;
}

/**
 * Búsqueda predictiva bilingüe a partir de la 2ª letra (query.trim().length >= 2).
 */
export function searchPredictiveProducts(
  rawQuery: string,
  listItems: ShoppingItem[],
  maxResults = 7,
  lang: "es" | "en" = "es"
): PredictiveResult {
  const clean = rawQuery.trim();
  const normQuery = normalizeText(clean);
  if (normQuery.length < 2) {
    return { suggestions: [], hasExactMatch: false };
  }

  const pendingSet = new Set(
    listItems.filter((i) => !i.is_purchased).map((i) => normalizeText(i.name))
  );

  const activeCatalog = lang === "en" ? ENGLISH_CATALOG : SPANISH_CATALOG;
  const mergedMap = new Map<string, CatalogEntry>();

  for (const it of listItems) {
    const k = normalizeText(it.name);
    if (!mergedMap.has(k)) {
      mergedMap.set(k, {
        name: it.name,
        category: it.category,
        icon: it.icon,
        isCustom: !ALL_BUILT_IN_CATALOG.some((c) => normalizeText(c.name) === k),
        alreadyPending: pendingSet.has(k),
      });
    }
  }

  for (const custom of loadCustomCatalog()) {
    const k = normalizeText(custom.name);
    if (!mergedMap.has(k)) {
      mergedMap.set(k, {
        ...custom,
        isCustom: true,
        alreadyPending: pendingSet.has(k),
      });
    }
  }

  for (const entry of activeCatalog) {
    const k = normalizeText(entry.name);
    if (!mergedMap.has(k)) {
      mergedMap.set(k, {
        ...entry,
        alreadyPending: pendingSet.has(k),
      });
    }
  }

  const scored: Array<{ entry: CatalogEntry; score: number }> = [];
  let hasExactMatch = false;

  for (const [normName, entry] of mergedMap.entries()) {
    if (normName === normQuery) {
      hasExactMatch = true;
      scored.push({ entry, score: 0 });
    } else if (normName.startsWith(normQuery)) {
      scored.push({ entry, score: 1 });
    } else if (normName.split(/\s+/).some((w) => w.startsWith(normQuery))) {
      scored.push({ entry, score: 2 });
    } else if (normName.includes(normQuery)) {
      scored.push({ entry, score: 3 });
    }
  }

  scored.sort((a, b) => {
    if (a.score !== b.score) return a.score - b.score;
    return a.entry.name.localeCompare(b.entry.name, lang);
  });

  return {
    suggestions: scored.slice(0, maxResults).map((s) => s.entry),
    hasExactMatch,
  };
}

export function classifyLocalFallback(rawText: string): {
  category: string;
  icon: string;
} {
  const norm = normalizeText(rawText);
  for (const entry of ALL_BUILT_IN_CATALOG) {
    const key = normalizeText(entry.name);
    if (norm === key || norm.includes(key)) {
      return { category: entry.category, icon: entry.icon };
    }
  }
  return { category: "Otros", icon: "🛍️" };
}
