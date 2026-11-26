import "reflect-metadata";
import { Logger } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { configureApp } from "./setup";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = configureApp(app);
  const port = config.get("PORT", { infer: true });
  await app.listen(port);
  Logger.log(`API on http://localhost:${port}/api/v1 (data: ${config.get("DATA_SOURCE", { infer: true })})`, "Bootstrap");
}

void bootstrap();
