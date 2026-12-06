import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  // 1. Seed Admin & Sample Customer Accounts
  const adminPasswordHash = await bcrypt.hash("Admin@1234", 10);
  const customerPasswordHash = await bcrypt.hash("Customer@1234", 10);

  const admin = await prisma.user.upsert({
    where: { email: "admin@alora.in" },
    update: {},
    create: {
      name: "Alora Admin",
      email: "admin@alora.in",
      passwordHash: adminPasswordHash,
      role: "ADMIN",
    },
  });

  const customer = await prisma.user.upsert({
    where: { email: "priya@alora.in" },
    update: {},
    create: {
      name: "Priya Sharma",
      email: "priya@alora.in",
      passwordHash: customerPasswordHash,
      role: "CUSTOMER",
    },
  });

  // 2. Seed Handcrafted Jewelry Products
  const products = [
    {
      name: "Kundan Pearl Choker Necklace",
      slug: "kundan-pearl-choker-necklace",
      description:
        "Category: Necklaces | Hand-set Kundan stones finished with freshwater pearl drops on an adjustable silk dori.",
      price: 2499.0,
      stock: 15,
      imageUrl: "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=800",
      isActive: true,
    },
    {
      name: "Temple Gold Layered Haram",
      slug: "temple-gold-layered-haram",
      description:
        "Category: Necklaces | Intricate 22k gold-plated handcrafted temple motif necklace for festive wear.",
      price: 3299.0,
      stock: 10,
      imageUrl: "https://images.unsplash.com/photo-1601121141799-c70a1871976b?w=800",
      isActive: true,
    },
    {
      name: "Lotus Filigree Jhumkas",
      slug: "lotus-filigree-jhumkas",
      description:
        "Category: Earrings | Lightweight antique gold-plated brass jhumkas featuring hand-carved lotus filigree.",
      price: 1299.0,
      stock: 25,
      imageUrl: "https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?w=800",
      isActive: true,
    },
    {
      name: "Chandbali Meenakari Drops",
      slug: "chandbali-meenakari-drops",
      description:
        "Category: Earrings | Crescent chandbali earrings with pastel enamel work and tiny pearl clusters.",
      price: 1499.0,
      stock: 18,
      imageUrl: "https://images.unsplash.com/photo-1630019852942-f89202989a59?w=800",
      isActive: true,
    },
    {
      name: "Moonstone Hammered Silver Ring",
      slug: "moonstone-hammered-silver-ring",
      description:
        "Category: Rings | 925 sterling silver hammered band bezel-set with a natural rainbow moonstone.",
      price: 1599.0,
      stock: 20,
      imageUrl: "https://images.unsplash.com/photo-1605100804763-247f67b3557e?w=800",
      isActive: true,
    },
    {
      name: "Zari Link Floral Bracelet",
      slug: "zari-link-floral-bracelet",
      description:
        "Category: Bracelets | Delicate hand-linked brass chain bracelet accented with miniature floral charms.",
      price: 1149.0,
      stock: 22,
      imageUrl: "https://images.unsplash.com/photo-1611591437281-460bfbe1220a?w=800",
      isActive: true,
    },
  ];

  for (const product of products) {
    await prisma.product.upsert({
      where: { slug: product.slug },
      update: {},
      create: product,
    });
  }

  console.log("Database seeded successfully:", {
    admin: admin.email,
    customer: customer.email,
    productsCount: products.length,
  });
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });