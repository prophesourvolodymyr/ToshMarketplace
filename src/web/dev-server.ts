import { fileURLToPath } from "node:url";
import { createMarketplaceWebServer } from "./server";
import { createMarketplaceWebFixture } from "./dev-fixture";

const requestedPort = Number(process.env.PORT ?? "3000");
const port = Number.isFinite(requestedPort) && requestedPort >= 0 ? Math.trunc(requestedPort) : 3000;
const siteDirectory = process.env.TOSH_SITE_DIR ?? fileURLToPath(new URL("../../../ToshWebsite/site", import.meta.url));
const fixture = await createMarketplaceWebFixture();
const server = await createMarketplaceWebServer(fixture.catalog, fixture.publishing, fixture.authorizer, port, fixture.economy, { siteDirectory });
console.log(`Tosh Marketplace web fixture listening at ${server.url}`);
console.log(`Website mount: ${siteDirectory} at /site/`);
