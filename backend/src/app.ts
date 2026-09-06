import express from "express";
import dotenv from "dotenv";
import morgan from "morgan";
import helmet from "helmet";
import slowDown from "express-slow-down";
import cors from "cors";
import router from "./router/main.route.js";

dotenv.config();

const limiter = slowDown({
  windowMs: 15 * 60 * 1000,
  delayAfter: 10,
  delayMs: (hits) => hits * 200,
  maxDelayMs: 5000,
});

const port = process.env.PORT || 5000;

const app = express();

app.use(
  helmet({
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        "font-src": ["'self'", "external-website.com"],
        "style-src": null,
      },
    },
    referrerPolicy: { policy: "no-referrer" },
    hsts: {
      maxAge: 86400,
      includeSubDomains: false,
    },
    noSniff: false,
    frameguard: { action: "deny" },
  }),
);

const corsOrigin = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(",").map((o) => o.trim())
  : false;

const corsOptions = {
  origin: corsOrigin,
  optionsSuccessStatus: 200,
};
app.use(cors(corsOptions));

const morganFormat = process.env.NODE_ENV === "production" ? "combined" : "dev";
app.use(morgan(morganFormat));
app.use(express.json());

app.use("/api", limiter, router);
app.all("/health", (_req, res) => {
  res.status(200).json({ status: "ok" });
});

app.listen(port, () => {
  if (process.env.NODE_ENV !== "production") {
    console.log(`SERVER AT ${port}`);
  }
});


  





