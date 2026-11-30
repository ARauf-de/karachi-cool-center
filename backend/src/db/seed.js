import ShopSettings from "../models/shopSettings.model.js";
import Service from "../models/service.model.js";
import { SHOP_DEFAULTS, SERVICE_DEFAULTS } from "./defaults.js";

const FACTORY_NAME = "My Repair Shop"; // default of the schema = settings never edited by the owner

// Safe to run any number of times. It never overwrites anything the owner already configured:
//  - settings: only fills a document that still has the factory name, and only its empty fields
//  - services: only inserts when there are no services at all
export async function ensureDefaults({ force = false } = {}) {
    await ShopSettings.updateOne({ key: "main" }, { $setOnInsert: { key: "main" } }, { upsert: true });
    const current = await ShopSettings.findOne({ key: "main" }).lean();
    // A system that was reset with "Create new system" belongs to a new owner: never put the sample shop back.
    if (!force && current.freshSystem) return { settingsChanged: false, servicesAdded: 0 };

    let settingsChanged = false;
    // Fields added in newer versions: fill them ONCE on a database that predates them (value missing, not merely empty).
    const NEW_KEYS = ["city", "experienceYears", "currency", "billServicesLine", "billFooterNote", "ownerName"];
    const migrate = {};
    for (const k of NEW_KEYS) if (current[k] === undefined && SHOP_DEFAULTS[k] !== undefined) migrate[k] = SHOP_DEFAULTS[k];
    if (!force && current.shopName && current.shopName !== FACTORY_NAME && Object.keys(migrate).length) {
        await ShopSettings.updateOne({ key: "main" }, { $set: migrate });
        settingsChanged = true;
    }
    if (force) {
        await ShopSettings.updateOne({ key: "main" }, { $set: SHOP_DEFAULTS });
        settingsChanged = true;
    } else if (!current.shopName || current.shopName === FACTORY_NAME) {
        const fill = { shopName: SHOP_DEFAULTS.shopName };
        for (const [k, v] of Object.entries(SHOP_DEFAULTS)) {
            if (k === "shopName") continue;
            if (!current[k] || (k === "tagline" && current[k] === "Professional AC & Refrigerator Repair")) fill[k] = v;
        }
        await ShopSettings.updateOne({ key: "main" }, { $set: fill });
        settingsChanged = true;
    }

    let servicesAdded = 0;
    if (force || (await Service.estimatedDocumentCount()) === 0) {
        if (force) await Service.deleteMany({});
        servicesAdded = (await Service.insertMany(SERVICE_DEFAULTS)).length;
    }
    return { settingsChanged, servicesAdded };
}
