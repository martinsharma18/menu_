// ============================================================
//  EDIT THIS FILE to change names, dishes and prices.
//  Items and prices were copied from images.jpg. The photo is small,
//  so please check lines marked CHECK against your printed menu.
// ============================================================

export const RESTAURANT = {
  name: 'Your Restaurant',
  tagline: 'Fresh food, made to order',
  currency: 'Rs',
  note: 'All prices include taxes. Our food may contain peanuts or other nut products.',
};

// color = the glow colour of that section
export const CATEGORIES = [
  { id: 'eggs', name: 'Eggs', color: '#ffc13b' },
  { id: 'breakfast', name: 'Breakfast', color: '#ff9457' },
  { id: 'salads', name: 'Salads', color: '#6fd36b' },
  { id: 'burgers', name: 'Burgers', color: '#ff6b45' },
  { id: 'sandwich', name: 'Sandwich', color: '#e8b56a' },
  { id: 'pizza', name: 'Pizza', color: '#ff5263' },
  { id: 'nibbles', name: 'Nibbles', color: '#f5d04a' },
  { id: 'spaghetti', name: 'Spaghetti', color: '#8fd3c1' },
];

// price : a number, or { veg: 540, nonveg: 745 } when there are two
// veg   : true / false (leave out when there are two prices)
// model : which 3D dish to draw.  opts : colours / toppings for it
// glb   : optional - your own 3D scan of the dish, e.g. 'models/pizza.glb'
export const ITEMS = [
  { id: 'mex-omelette', cat: 'eggs', name: 'Mexican Omelette', price: 415, veg: false, model: 'omelette',
    desc: 'Sweet corn, peppers, boiled potato, onion and jalapeño.' },
  { id: 'choice-egg', cat: 'eggs', name: 'Choice of Egg', price: 355, veg: false, model: 'friedegg', // CHECK price
    desc: 'Two eggs your way: poached, sunny side up, boiled or scrambled.' },

  { id: 'french-toast', cat: 'breakfast', name: 'French Toast', price: 445, veg: false, model: 'toast', // CHECK price
    desc: 'Golden toast with fruit, butter scotch and honey.' },
  { id: 'croissant-sand', cat: 'breakfast', name: 'Egg Croissant Sandwich', price: 795, veg: false, model: 'croissant', opts: { filled: true }, // CHECK price
    desc: 'Buttery croissant with sausage, scrambled egg and hash brown.' },
  { id: 'benedict', cat: 'breakfast', name: 'Egg Benedict', price: { veg: 715, nonveg: 815 }, model: 'benedict',
    desc: 'Poached egg and hollandaise with sautéed vegetables or bacon.' },
  { id: 'yoghurt', cat: 'breakfast', name: 'Yoghurt Layer Pot', price: 495, veg: true, model: 'yoghurt', // CHECK price
    desc: 'Seasonal fruit layered with yoghurt, granola and sweet curd.' },
  { id: 'combo', cat: 'breakfast', name: "Chef's Combo Breakfast", price: 745, veg: false, model: 'platter', // CHECK price
    desc: 'Bacon or ham, sausage, hash brown, beans, mushrooms, toast and eggs.' },

  { id: 'caesar', cat: 'salads', name: 'Caesar Salad', price: { veg: 485, nonveg: 675 }, model: 'salad', opts: { kind: 'caesar' }, // CHECK price
    desc: 'Crisp lettuce, croutons and parmesan in Caesar dressing.' },
  { id: 'fruit-salad', cat: 'salads', name: 'Fruits Salad', price: 405, veg: true, model: 'salad', opts: { kind: 'fruit' },
    desc: 'A bright bowl of fresh seasonal fruit.' },
  { id: 'tuna-salad', cat: 'salads', name: 'Tuna Salad', price: 700, veg: false, model: 'salad', opts: { kind: 'tuna' },
    desc: 'Tuna over fresh greens and vegetables.' },

  { id: 'special-burger', cat: 'burgers', name: 'Special Burger', price: 715, veg: false, model: 'burger',
    desc: 'The house burger: juicy patty, cheese and fresh salad.' },
  { id: 'chicken-burger', cat: 'burgers', name: 'Crispy Chicken Burger', price: 635, veg: false, model: 'burger', opts: { crispy: true },
    desc: 'Crunchy fried chicken with lettuce, tomato and cheese.' },
  { id: 'veg-burger', cat: 'burgers', name: 'Veg Burger', price: 615, veg: true, model: 'burger', opts: { veg: true },
    desc: 'Crisp vegetable patty with cheese and salad.' },

  { id: 'smoked-sand', cat: 'sandwich', name: 'Smoked Chicken Sandwich', price: 815, veg: false, model: 'sandwich', opts: { fill: 0xd9a57a },
    desc: 'Smoked chicken, lettuce, tomato, onion, cucumber and cheddar.' },
  { id: 'veg-baguette', cat: 'sandwich', name: 'Grilled Veg Baguette', price: 615, veg: true, model: 'baguette', // CHECK price
    desc: 'Grilled vegetables with balsamic sauce and cheddar.' },
  { id: 'club', cat: 'sandwich', name: 'Club Sandwich', price: 815, veg: false, model: 'sandwich',
    desc: 'Grilled vegetables or chicken, egg mayo, fried egg and cheese.' },
  { id: 'special-sand', cat: 'sandwich', name: 'Special Sandwich', price: 815, veg: false, model: 'sandwich', opts: { fill: 0xc9603a },
    desc: 'Chicken, bacon, lettuce, pickle, caramelised onion and house sauce.' },
  { id: 'tuna-sand', cat: 'sandwich', name: 'Tuna Mayo Sandwich', price: 815, veg: false, model: 'sandwich', opts: { fill: 0xe0b7a8 },
    desc: 'Tuna mayo, lettuce, onion, tomato, cucumber and cheddar.' },

  { id: 'pz-bbq', cat: 'pizza', name: 'BBQ Chicken', price: 890, veg: false, model: 'pizza', // CHECK price
    opts: { sauce: 0x7a2b12, top: [['chunk', 0xc98a4a], ['ring', 0xf3e6f0]] },
    desc: 'Tomato sauce, mozzarella, roast chicken, onion rings and BBQ sauce.' },
  { id: 'pz-pepperoni', cat: 'pizza', name: 'Smoked Pepperoni', price: 1055, veg: false, model: 'pizza',
    opts: { top: [['disc', 0xa82318], ['disc', 0xa82318], ['ring', 0xf3e6f0]] },
    desc: 'Smoked pepperoni with onion rings.' },
  { id: 'pz-hawaiian', cat: 'pizza', name: 'Hawaiian', price: 995, veg: false, model: 'pizza',
    opts: { top: [['chunk', 0xffd23f], ['slab', 0xe88a86], ['ring', 0x2f8f3a], ['disc', 0x241a1a]] },
    desc: 'Pineapple, ham, black olives, onion, sweet pepper and oregano.' },
  { id: 'pz-margherita', cat: 'pizza', name: 'Margherita', price: 675, veg: true, model: 'pizza',
    desc: 'Tomato sauce, mozzarella, olive oil and basil.' },
  { id: 'pz-funghi', cat: 'pizza', name: 'Funghi', price: 775, veg: true, model: 'pizza',
    opts: { top: [['mush', 0xc9a57c], ['mush', 0xa88360], ['ring', 0x2f8f3a]] },
    desc: 'Mushroom, cheese and capsicum.' },
  { id: 'pz-marinara', cat: 'pizza', name: 'La Marinara', price: 545, veg: true, model: 'pizza',
    opts: { noCheese: true, top: [['leaf', 0x2f8f2f], ['disc', 0xe8402c], ['slab', 0xf6e7b0]] },
    desc: 'Marinara sauce, garlic oil, fresh basil and cherry tomato.' },
  { id: 'pz-smoked', cat: 'pizza', name: 'Smoked Chicken', price: 890, veg: false, model: 'pizza',
    opts: { top: [['chunk', 0xd9a57a], ['ring', 0x3f9a3a], ['disc', 0x241a1a]] },
    desc: 'Smoked chicken, green pepper, black olives and fresh rosemary.' },
  { id: 'pz-nepali', cat: 'pizza', name: 'Nepali Spicy', price: 995, veg: false, model: 'pizza',
    opts: { sauce: 0xa3170c, top: [['chunk', 0x7b3218], ['ring', 0x2f8f3a], ['leaf', 0x3f9a3a], ['ring', 0xd9201a]] },
    desc: 'Nepali spices, minced meat, coriander and chilli.' },
  { id: 'pz-tuna', cat: 'pizza', name: 'Tuna Pizza', price: 995, veg: false, model: 'pizza',
    opts: { top: [['chunk', 0xd8a89a], ['ring', 0xf3e6f0], ['disc', 0x241a1a], ['slab', 0xe8402c]] },
    desc: 'Tuna, tomato, onion rings and olives.' },

  { id: 'bruschetta', cat: 'nibbles', name: 'Bruschetta', price: 480, veg: true, model: 'bread', opts: { bruschetta: true },
    desc: 'Toast topped with diced tomato, onion, Italian herbs and balsamic.' },
  { id: 'nachos', cat: 'nibbles', name: 'Loaded Nachos', price: 660, veg: false, model: 'nachos',
    desc: 'Salsa, chicken or baked beans, avocado, sour cream and jalapeño.' },
  { id: 'wedges', cat: 'nibbles', name: 'Potato Wedges', price: 405, veg: true, model: 'wedges',
    desc: 'Thick deep-fried potato wedges with tomato ketchup.' },
  { id: 'fries', cat: 'nibbles', name: 'French Fries', price: 340, veg: true, model: 'fries',
    desc: 'Thin, crisp fries with tomato ketchup.' },
  { id: 'garlic-bread', cat: 'nibbles', name: 'Garlic Bread', price: 185, veg: true, model: 'bread',
    desc: 'Toasted bread with garlic butter and a hint of parsley.' },
  { id: 'sausage', cat: 'nibbles', name: 'Sausage', price: 405, veg: false, model: 'sausage',
    desc: 'Grilled sausages, served hot.' },
  { id: 'fish-chips', cat: 'nibbles', name: 'Fish and Chips', price: 815, veg: false, model: 'fishchips', // CHECK price
    desc: 'Battered fish fillet, deep fried, with potato chips and sauce.' },
  { id: 'croissant', cat: 'nibbles', name: 'Plain Croissant', price: 240, veg: true, model: 'croissant',
    desc: 'Flaky and buttery.' },
  { id: 'hash-brown', cat: 'nibbles', name: 'Hash Brown', price: 250, veg: true, model: 'hashbrown',
    desc: 'Crisp golden potato patties.' },

  { id: 'carbonara', cat: 'spaghetti', name: 'Carbonara', price: { veg: 540, nonveg: 745 }, model: 'spaghetti',
    opts: { sauce: 0xf6e3ae, bits: 0xb5482f },
    desc: 'Cream and egg yolk with bacon or mixed vegetables.' },
  { id: 'pesto', cat: 'spaghetti', name: 'Pesto', price: { veg: 675, nonveg: 810 }, model: 'spaghetti', // CHECK price
    opts: { sauce: 0x4f7d22, bits: 0xc99a5b, pasta: 0xc9cc62 },
    desc: 'Homemade basil pesto and cream with vegetables or chicken sausage.' },
  { id: 'bolognese', cat: 'spaghetti', name: 'Chicken Bolognese', price: 675, veg: false, model: 'spaghetti',
    opts: { sauce: 0x8f2a12, bits: 0x6b2a12 },
    desc: 'Homemade minced chicken cooked in marinara sauce.' },
  { id: 'red-sauce', cat: 'spaghetti', name: 'Red Sauce', price: { veg: 540, nonveg: 675 }, model: 'spaghetti',
    desc: 'Tomato sauce with mushrooms or chicken sausage.' },
];
