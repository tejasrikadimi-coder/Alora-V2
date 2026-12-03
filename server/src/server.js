import "dotenv/config";
import app from "./app.js";
import { prisma } from "./config/db.js";

const port = Number(process.env.PORT) || 5000;
const server = app.listen(port, () => {
  console.log(`Alora API listening on port ${port}`);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  });
}
