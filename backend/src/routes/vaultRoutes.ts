import { Router } from "express";
import { vaultController } from "../controllers/vaultController";
import { requireAuth } from "../middlewares/authMiddleware";

const router = Router();

router.use(requireAuth);

router.get("/", vaultController.getVault);
router.post("/", vaultController.updateVault);

export default router;
