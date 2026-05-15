import app from "./app";
import prisma from "./prisma";

const PORT = process.env.PORT!;

const startServer = async () => {
  try {
    await prisma.$connect();

    app.listen(PORT, () => {
      console.log(`Сервер Agnos запущено на http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Помилка запуску сервера:", error);
    await prisma.$disconnect();
    process.exit(1);
  }
};

startServer();
