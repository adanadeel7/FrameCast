import { createQrController } from "../controllers/qr.controller.js";
import express from "express";

const qrRoute = express.Router()
qrRoute.get('/qr',createQrController)

export default qrRoute
