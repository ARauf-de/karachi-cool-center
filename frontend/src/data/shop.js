// Built-in shop profile + catalogue.
// The website ALWAYS has these to show, even when the backend/database is offline. When the backend answers,
// whatever the owner saved in Dashboard -> Settings overrides these values (only non-empty fields).
// Keep in sync with backend/src/db/defaults.js (used to seed the database the first time).

export const SHOP_DEFAULTS = {
  shopName: "Karachi Cool Center",
  ownerName: "Abdul Ghafoor",
  city: "Faisalabad",
  experienceYears: 30,
  currency: "PKR",
  billServicesLine: "Window AC, Split Unit, Pack Unit, Refrigerator, Deep Freezer, Water Dispenser, Water Cooler, Washing Machine & Home Service Available — Repairing & Sale Purchase of all Electronic Items",
  billFooterNote: "Thank you for choosing us. Please keep this bill for any warranty claim.",
  tagline: "Fridge, AC & Cooling Appliance Repair in Faisalabad",
  description:
    "Karachi Cool Center is a family workshop on College Road, Faisalabad, run by Abdul Ghafoor, who has 30 years of hands-on experience repairing cooling appliances — including years of the same work with the Pakistan Army.\n" +
    "We repair fridges, split and floor-standing ACs, deep freezers, water dispensers and water coolers, and we also sell and buy used ACs. Home service is available.\n" +
    "We started in Karachi and moved to Faisalabad in 2022.",
  address: "Naimat Colony No. 1, College Road, near Khyber Bakery, Faisalabad, Punjab, Pakistan",
  primaryPhone: "0300 2956617",
  secondaryPhone: "0346 3230702",
  whatsappNumber: "0346 3230702",
  whatsappNumber2: "0315 8987805",
  billPaper: "a5",
  heroBadge: "",
  heroLine1: "",
  heroHighlight: "",
  heroLine2: "",
  heroSubtitle: "",
  email: "",
  businessHours: "",
  facebookUrl: "",
  instagramUrl: "",
  googleMapsUrl: "https://share.google/Kpp7W3zvUYkQqGSgV",
  logoUrl: ""
};

// Printed on every bill that carries a warranty (editable per bill). Change the wording to match the shop's real policy.
export const DEFAULT_WARRANTY_TERMS =
  "Warranty covers only the work / parts marked as covered on this bill. It does not cover physical or water damage, voltage fluctuation, misuse, or opening / repair of the appliance by anyone else. Please keep this bill and show it for any warranty claim.";

export const OWNER = {
  name: "Abdul Ghafoor",
  title: "Owner & Master Technician",
  experienceYears: 30,
  movedYear: 2022,
  from: "Karachi",
  city: "Faisalabad"
};

// The six appliances the shop repairs. `id` is also the key of the 3D model.
export const APPLIANCES = [
  {
    id: "fridge",
    name: "Refrigerator",
    short: "Fridge",
    blurb: "Single-door, double-door and no-frost fridges — repaired at the shop or at your home.",
    fixes: ["Not cooling / weak cooling", "Gas leakage & refilling", "Compressor, relay & overload", "Thermostat & defrost faults", "Ice build-up, water leakage", "Door seals & noise"]
  },
  {
    id: "split-ac",
    name: "Split AC",
    short: "Split AC",
    blurb: "Wall-mounted split ACs, including inverter models — repair, gas, service and fitting.",
    fixes: ["Not cooling / gas charging", "Water dripping from indoor unit", "PCB & inverter faults", "Compressor & fan motor", "Full service & cleaning", "Installation & uninstallation"]
  },
  {
    id: "deep-freezer",
    name: "Deep Freezer",
    short: "Deep Freezer",
    blurb: "Chest and upright deep freezers for homes, shops and dairies.",
    fixes: ["Not freezing / slow freezing", "Compressor & capacitor", "Gas leakage & refilling", "Thermostat replacement", "Lid / door seal replacement", "Frost & water problems"]
  },
  {
    id: "floor-ac",
    name: "Floor Standing AC",
    short: "Floor AC",
    blurb: "Tower / cabinet ACs for big rooms, offices, shops and halls.",
    fixes: ["Weak or no cooling", "Gas filling & leak repair", "Blower & fan motor", "Drain & water leakage", "Control board & remote", "Installation & shifting"]
  },
  {
    id: "dispenser",
    name: "Water Dispenser",
    short: "Dispenser",
    blurb: "Hot & cold bottle dispensers for homes and offices.",
    fixes: ["Cold water not cooling", "Hot water not heating", "Tap & pipe leakage", "Cooling system & gas", "Heating element & thermostat", "Compressor / cooling-chip faults"]
  },
  {
    id: "water-cooler",
    name: "Water Cooler",
    short: "Water Cooler",
    blurb: "Stainless-steel electric water coolers for shops, schools, mosques and factories.",
    fixes: ["Water not cold", "Tank & tap leakage", "Compressor & gas", "Cooling-coil repair", "Thermostat & wiring", "Cleaning & maintenance"]
  }
];

// Shown on the website when the service list cannot be loaded. Price 0 means "call for price".
export const FALLBACK_SERVICES = [
  { serviceType: "Fridge Repair", servicePayment: 0, description: "Not cooling, gas, compressor, thermostat, ice build-up and leakage." },
  { serviceType: "Split AC Repair", servicePayment: 0, description: "Cooling faults, PCB / inverter problems, water leakage and noise." },
  { serviceType: "Deep Freezer Repair", servicePayment: 0, description: "Freezing problems, compressor, gas, thermostat and lid seals." },
  { serviceType: "Floor Standing AC Repair", servicePayment: 0, description: "Cooling, blower, fan motor, gas and control-board faults." },
  { serviceType: "Water Dispenser Repair", servicePayment: 0, description: "Hot / cold not working, tap leakage and cooling system repair." },
  { serviceType: "Water Cooler Repair", servicePayment: 0, description: "Not cooling, tank leakage, compressor and cooling-coil repair." },
  { serviceType: "AC Gas Charging", servicePayment: 0, description: "Leak check and gas refilling for split and floor-standing ACs." },
  { serviceType: "AC Service & Cleaning", servicePayment: 0, description: "Indoor / outdoor unit cleaning and full health check." },
  { serviceType: "AC Installation & Uninstallation", servicePayment: 0, description: "Fitting, removal and shifting of split and floor-standing ACs." },
  { serviceType: "Home Service Visit", servicePayment: 0, description: "Our technician comes to your home or shop in Faisalabad." }
].map((s, i) => ({ ...s, _id: `fallback-${i}` }));

export const hasValue = (v) => typeof v === "string" ? v.trim() !== "" : v !== undefined && v !== null;
