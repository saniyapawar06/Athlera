import { existsSync } from "node:fs";
import { MongoClient } from "mongodb";
import { createApi } from "./api";
async function main() {
  if (existsSync(".env")) process.loadEnvFile(".env");
  const uri = process.env.MONGO_URI;
  if (!uri) throw Error("Set MONGO_URI to a dedicated staging replica set");
  const client = await MongoClient.connect(uri);
  const app = await createApi(client);
  app.listen(Number(process.env.PORT ?? 3100), process.env.HOST ?? "127.0.0.1");
}
main().catch(() => {
  console.error("Check staging replica set and MONGO_URI");
  process.exitCode = 1;
});
