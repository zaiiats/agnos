import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import dotenv from "dotenv";

import authRoutes from "./routes/authRoutes";
import vaultRoutes from "./routes/vaultRoutes";

import {
  securityHeaders,
  apiLimiter,
} from "./middlewares/securityMiddleware";

dotenv.config();

const app = express();

app.use(securityHeaders);

app.use(
  cors({
    origin: process.env.CLIENT_URL,
    credentials: true,
  }),
);

app.use(express.json());
app.use(cookieParser());
app.use(apiLimiter);

app.use("/api/auth", authRoutes);
app.use("/api/vault", vaultRoutes);

app.get("/api/health", (req, res) => {
  res.status(200).json({ status: "OK", message: "Agnos Backend is running!" });
});

app.use((req, res) => {
  res.status(404).json({ message: "Not found!" });
});

export default app;
