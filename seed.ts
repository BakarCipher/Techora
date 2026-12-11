import { provisionAdministrator } from "../src/lib/admin-bootstrap";
import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
const db = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: process.env.DATABASE_URL,
    max: 1,
    idleTimeoutMillis: 1000,
  }),
});
const groups = [
  {
    name: "Mobile Accessories",
    slug: "mobile-accessories",
    image: "charger",
    children: [
      "Phone cases",
      "Chargers",
      "USB cables",
      "Power banks",
      "Screen protectors",
      "Car chargers",
    ],
  },
  {
    name: "Computer Accessories",
    slug: "computer-accessories",
    image: "keyboard",
    children: [
      "Keyboards",
      "Mice",
      "Monitors",
      "Webcams",
      "USB hubs",
      "Laptop stands",
    ],
  },
  {
    name: "Gaming Accessories",
    slug: "gaming-accessories",
    image: "controller",
    children: [
      "Gaming headsets",
      "Gaming keyboards",
      "Controllers",
      "Mousepads",
      "RGB accessories",
    ],
  },
  {
    name: "Smart Gadgets",
    slug: "smart-gadgets",
    image: "headphones",
    children: [
      "Wireless earbuds",
      "Smartwatches",
      "Bluetooth speakers",
      "Smart home accessories",
    ],
  },
];
const slug = (s: string) => s.toLowerCase().replaceAll(" ", "-");
const specs = [
  ["Studio Wireless Headphones", "headphones", 18900, 3],
  ["Nova Mechanical Keyboard", "keyboard", 12900, 1],
  ["Arc Wireless Mouse", "mouse", 6400, 1],
  ["Pulse Pro Earbuds", "earbuds", 8900, 3],
  ["65W GaN Fast Charger", "charger", 5400, 0],
  ["Play Wireless Controller", "controller", 11500, 2],
  ["Loop Smart Watch", "watch", 16900, 3],
  ["Sound Mini Speaker", "speaker", 7200, 3],
  ["MagSafe Clear Case", "phone", 2800, 0],
  ["20,000mAh Power Bank", "charger", 6900, 0],
  ["Braided USB-C Cable", "charger", 1900, 0],
  ["Aluminum Laptop Stand", "keyboard", 4800, 1],
  ["7-in-1 USB-C Hub", "charger", 7600, 1],
  ["1080p Studio Webcam", "speaker", 9400, 1],
  ["RGB Extended Mousepad", "keyboard", 3200, 2],
  ["Surround Gaming Headset", "headphones", 9900, 2],
  ["Compact Gaming Keyboard", "keyboard", 8700, 2],
  ["Wireless Charging Pad", "charger", 3900, 0],
  ["Privacy Screen Protector", "phone", 1600, 0],
  ["Dual Port Car Charger", "charger", 2900, 0],
  ["27-inch QHD Monitor", "keyboard", 68900, 1],
  ["Silent Wireless Keyboard", "keyboard", 6200, 1],
  ["Precision Gaming Mouse", "mouse", 7900, 2],
  ["Smart Ambient Light", "speaker", 4600, 3],
  ["Fitness Smart Band", "watch", 5900, 3],
  ["Waterproof Sport Earbuds", "earbuds", 6900, 3],
  ["Portable Bluetooth Speaker", "speaker", 12400, 3],
  ["Slim Laptop Sleeve", "keyboard", 3400, 1],
  ["Magnetic Phone Mount", "phone", 2500, 0],
  ["120W Charging Station", "charger", 14900, 0],
  ["Ergonomic Vertical Mouse", "mouse", 8100, 1],
  ["Studio Monitor Light Bar", "speaker", 9900, 1],
  ["Console Charging Dock", "controller", 5900, 2],
  ["RGB Desk Light Strip", "speaker", 4200, 2],
  ["Travel Tech Organizer", "phone", 3900, 0],
  ["100W USB-C Cable", "charger", 2600, 0],
  ["Pro ANC Earbuds", "earbuds", 15900, 3],
  ["Premium Leather Case", "phone", 4500, 0],
  ["Low Profile Keyboard", "keyboard", 18900, 1],
  ["Smart Home Plug", "charger", 3400, 3],
] as const;
try {
  const categories = [];
  for (let i = 0; i < groups.length; i++) {
    const g = groups[i];
    const c = await db.category.upsert({
      where: { slug: g.slug },
      create: {
        name: g.name,
        slug: g.slug,
        image: "/images/catalog-" + g.image + "-v2.webp",
        position: i,
      },
      update: {},
    });
    categories.push(c);
    for (let n = 0; n < g.children.length; n++)
      await db.category.upsert({
        where: { slug: slug(g.children[n]) },
        create: {
          name: g.children[n],
          slug: slug(g.children[n]),
          parentId: c.id,
          position: n,
        },
        update: {},
      });
  }
  const brands = [];
  for (const name of ["Techora Studio", "Volt", "Orbit", "Keycraft", "Pulse"])
    brands.push(
      await db.brand.upsert({ where: { name }, create: { name }, update: {} }),
    );
  for (let i = 0; i < specs.length; i++) {
    const [name, asset, price, group] = specs[i];
    const p = await db.product.upsert({
      where: { slug: slug(name) },
      create: {
        name,
        slug: slug(name),
        description: `${name} brings thoughtful design and reliable performance to your everyday. A carefully selected addition to your setup, made for the way you work, play, and connect. Development sample: specifications are illustrative, not manufacturer claims.`,
        categoryId: categories[group].id,
        brandId: brands[i % brands.length].id,
        featured: i === 0 || i === 3,
        demo: true,
        specifications: {
          Finish: "Graphite / cloud white",
          Connection:
            asset === "keyboard" ? "USB-C / Bluetooth" : "Wireless / USB-C",
          Package: "Product, quick start guide, charging cable",
          Note: "Demo catalog — illustrative specifications",
        },
        images: {
          create: [
            {
              url: "/images/catalog-" + asset + "-v2.webp",
              alt: name,
              position: 0,
            },
          ],
        },
        variants: {
          create: [
            {
              name: "Graphite",
              sku: "TEC-" + String(i + 1).padStart(4, "0") + "-G",
              price: price * 100,
              salePrice: i % 3 === 0 ? Math.round(price * 0.85) * 100 : null,
              stock: i % 9 === 0 ? 4 : 20 + i,
            },
            {
              name: "Cloud White",
              sku: "TEC-" + String(i + 1).padStart(4, "0") + "-W",
              price: (price + 500) * 100,
              stock: 12 + i,
            },
          ],
        },
      },
      update: {},
    });
    void p;
  }
  const content: Record<string, string> = {
    announcement:
      "A little upgrade. A big difference. Free shipping on orders over Rs 15,000.",
    heroTitle: "Small upgrades.\nExtraordinary everyday.",
    heroSubtitle:
      "Discover thoughtfully selected tech that brings more to the way you work, play, and connect.",
    heroEyebrow: "THE EVERYDAY, UPGRADED",
    footer: "Thoughtfully selected tech. Exceptionally better everyday.",
    contact:
      "This is a development store. Configure your customer support email, phone, and business address in Store Content before launch.",
    shipping:
      "Development policy: Standard delivery across Pakistan. Shipping is PKR 250, or free above PKR 15,000. Confirm courier coverage and delivery estimates before launch.",
    returns:
      "Development policy: Contact the store before requesting a return. Configure your final return window, warranty terms, and eligibility before launch.",
    showTrending: "true",
    showCategories: "true",
  };
  for (const [key, value] of Object.entries(content))
    await db.content.upsert({
      where: { key },
      create: { key, value },
      update: {},
    });
  await db.promotion.upsert({
    where: { code: "UPGRADE10" },
    create: {
      name: "A welcome little upgrade.",
      description: "10% off your first finds. Minimum order PKR 5,000.",
      code: "UPGRADE10",
      type: "PERCENT",
      amount: 10,
      minimum: 500000,
      startsAt: new Date(Date.now() - 86400000),
      endsAt: new Date(Date.now() + 90 * 86400000),
      usageLimit: 500,
      productIds: [],
      categoryIds: [],
    },
    update: {},
  });
  const all = await db.product.findMany({ include: { variants: true } });
  for (let i = 1; i <= 6; i++) {
    for (let j = 0; j < 4; j++) {
      const v = all[(i * 4 + j) % all.length].variants[0];
      const p = all.find((p) => p.id === v.productId)!;
      const createdAt = new Date(Date.now() - (i * 4 + j) * 86400000);
      const number = `DEMO-${i}-${j}`;
      const price = v.salePrice ?? v.price;
      await db.order.upsert({
        where: { number },
        create: {
          number,
          status: j === 0 ? "PENDING" : "DELIVERED",
          subtotal: price,
          shipping: 25000,
          total: price + 25000,
          demo: true,
          createdAt,
          address: {
            recipient: `Demo recipient ${i}`,
            phone: "03000000000",
            street: "Demo address — not a real customer",
            city: "Lahore",
            postalCode: "54000",
          },
          items: {
            create: {
              productId: p.id,
              variantId: v.id,
              name: p.name,
              sku: v.sku,
              unitPrice: price,
              quantity: 1,
            },
          },
          payment: {
            create: {
              amount: price + 25000,
              status: j === 0 ? "UNPAID" : "PAID",
            },
          },
          history: {
            create: {
              status: j === 0 ? "PENDING" : "DELIVERED",
              note: "Seeded development record",
              actorId: "system:seed",
              createdAt,
            },
          },
        },
        update: {},
      });
    }
  }
  console.log(
    "Demo data ready: 40 products, 80 variants, 25 categories, 24 demo orders. Administrator provisioning is controlled by private environment variables.",
  );
  await provisionAdministrator(db, process.env);
} finally {
  await db.$disconnect();
}
