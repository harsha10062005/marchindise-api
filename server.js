const express = require("express");
const cors = require("cors");
const productsData = require("./data/products.json");

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

const allProducts = productsData.products;

function paginate(items, req) {
  const limit = Math.max(1, Number(req.query.limit) || 30);
  const skip = Math.max(0, Number(req.query.skip) || 0);
  return {
    products: items.slice(skip, skip + limit),
    total: items.length,
    skip,
    limit
  };
}

function applySort(items, req) {
  const { sortBy, order = "asc" } = req.query;
  if (!sortBy) return items;

  const allowed = ["price", "rating", "title", "stock", "reviewCount"];
  if (!allowed.includes(sortBy)) return items;

  return [...items].sort((a, b) => {
    const av = a[sortBy];
    const bv = b[sortBy];
    const result = typeof av === "string"
      ? av.localeCompare(bv)
      : av - bv;
    return order.toLowerCase() === "desc" ? -result : result;
  });
}

function applyFilters(items, req) {
  let result = [...items];
  const { category, character, minPrice, maxPrice, minRating } = req.query;

  if (category) {
    result = result.filter(p => p.category.toLowerCase() === category.toLowerCase());
  }

  if (character) {
    result = result.filter(p => p.character.toLowerCase() === character.toLowerCase());
  }

  if (minPrice !== undefined) {
    result = result.filter(p => p.price >= Number(minPrice));
  }

  if (maxPrice !== undefined) {
    result = result.filter(p => p.price <= Number(maxPrice));
  }

  if (minRating !== undefined) {
    result = result.filter(p => p.rating >= Number(minRating));
  }

  return result;
}

function searchProducts(items, query) {
  const q = query.toLowerCase();
  return items.filter(p =>
    p.title.toLowerCase().includes(q) ||
    p.description.toLowerCase().includes(q) ||
    p.category.toLowerCase().includes(q) ||
    p.character.toLowerCase().includes(q) ||
    p.collection.toLowerCase().includes(q) ||
    p.tags.some(tag => tag.toLowerCase().includes(q))
  );
}

app.get("/", (req, res) => {
  res.json({
    message: "Demon Slayer Merchandise REST API",
    version: "1.0.0",
    endpoints: [
      "/products",
      "/products/:id",
      "/products/search?q=tanjiro",
      "/products/category/Hoodies",
      "/products/character/Tanjiro%20Kamado",
      "/products/featured",
      "/products/bestsellers",
      "/products/new",
      "/products/random",
      "/products/random/5",
      "/categories",
      "/characters"
    ]
  });
});

app.get("/products/search", (req, res) => {
  const q = String(req.query.q || "").trim();
  if (!q) return res.status(400).json({ message: "Search query q is required", status: 400 });

  let result = searchProducts(allProducts, q);
  result = applyFilters(result, req);
  result = applySort(result, req);
  res.json(paginate(result, req));
});

app.get("/products/category/:category", (req, res) => {
  const category = req.params.category;
  const result = allProducts.filter(
    p => p.category.toLowerCase() === category.toLowerCase()
  );

  if (result.length === 0) {
    return res.status(404).json({ message: "Category not found", status: 404 });
  }

  res.json(paginate(result, req));
});

app.get("/products/character/:character", (req, res) => {
  const character = decodeURIComponent(req.params.character);
  const result = allProducts.filter(
    p => p.character.toLowerCase() === character.toLowerCase()
  );

  if (result.length === 0) {
    return res.status(404).json({ message: "Character not found", status: 404 });
  }

  res.json(paginate(result, req));
});

app.get("/products/featured", (req, res) => {
  res.json(paginate(allProducts.filter(p => p.isFeatured), req));
});

app.get("/products/bestsellers", (req, res) => {
  res.json(paginate(allProducts.filter(p => p.isBestSeller), req));
});

app.get("/products/new", (req, res) => {
  res.json(paginate(allProducts.filter(p => p.isNew), req));
});

app.get("/products/random/:count", (req, res) => {
  const count = Math.max(1, Number(req.params.count) || 1);
  const shuffled = [...allProducts].sort(() => Math.random() - 0.5);
  res.json({ products: shuffled.slice(0, count), total: Math.min(count, allProducts.length) });
});

app.get("/products/random", (req, res) => {
  const product = allProducts[Math.floor(Math.random() * allProducts.length)];
  res.json(product);
});

app.get("/products/:id", (req, res) => {
  const id = Number(req.params.id);
  const product = allProducts.find(p => p.id === id);

  if (!product) {
    return res.status(404).json({ message: "Product not found", status: 404 });
  }

  res.json(product);
});

app.get("/products", (req, res) => {
  let result = applyFilters(allProducts, req);
  result = applySort(result, req);
  res.json(paginate(result, req));
});

app.get("/categories", (req, res) => {
  const map = {};
  allProducts.forEach(p => {
    map[p.category] = (map[p.category] || 0) + 1;
  });

  res.json({
    categories: Object.entries(map).map(([name, count]) => ({
      name,
      slug: name.toLowerCase().replace(/\s+/g, "-"),
      count
    }))
  });
});

app.get("/characters", (req, res) => {
  const map = {};
  allProducts.forEach(p => {
    map[p.character] = (map[p.character] || 0) + 1;
  });

  res.json({
    characters: Object.entries(map).map(([name, count]) => ({ name, count }))
  });
});

app.post("/products", (req, res) => {
  const nextId = Math.max(...allProducts.map(p => p.id)) + 1;
  const product = { id: nextId, ...req.body };
  allProducts.push(product);
  res.status(201).json(product);
});

app.patch("/products/:id", (req, res) => {
  const id = Number(req.params.id);
  const index = allProducts.findIndex(p => p.id === id);

  if (index === -1) {
    return res.status(404).json({ message: "Product not found", status: 404 });
  }

  allProducts[index] = { ...allProducts[index], ...req.body, id };
  res.json(allProducts[index]);
});

app.put("/products/:id", (req, res) => {
  const id = Number(req.params.id);
  const index = allProducts.findIndex(p => p.id === id);

  if (index === -1) {
    return res.status(404).json({ message: "Product not found", status: 404 });
  }

  allProducts[index] = { id, ...req.body };
  res.json(allProducts[index]);
});

app.delete("/products/:id", (req, res) => {
  const id = Number(req.params.id);
  const index = allProducts.findIndex(p => p.id === id);

  if (index === -1) {
    return res.status(404).json({ message: "Product not found", status: 404 });
  }

  const deleted = allProducts.splice(index, 1)[0];
  res.json({ id, message: "Product deleted successfully", product: deleted });
});

app.listen(PORT, () => {
  console.log(`Demon Slayer API running on http://localhost:${PORT}`);
});
