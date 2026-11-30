// First-run data for Karachi Cool Center. Used by the automatic seeding (src/db/seed.js) and `npm run seed`.
// Keep in sync with frontend/src/data/shop.js (the website shows the same details if the backend is offline).

export const SHOP_DEFAULTS = {
    shopName: "Karachi Cool Center",
    ownerName: "Abdul Ghafoor",
    city: "Faisalabad",
    experienceYears: 30,
    currency: "PKR",
    billServicesLine: "Window AC, Split Unit, Pack Unit, Refrigerator, Deep Freezer, Water Dispenser, Water Cooler, Washing Machine & Home Service Available. Repairing & Sale Purchase of all Electronic Items.",
    billFooterNote: "Thank you for your business. Please keep this bill for any warranty claim.",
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
    googleMapsUrl: "https://share.google/Kpp7W3zvUYkQqGSgV"
};

// servicePayment 0 = "call for price" on the website. The owner sets real prices in Dashboard -> Services.
export const SERVICE_DEFAULTS = [
    ["Fridge Repair", "Not cooling, gas, compressor, thermostat, ice build-up and leakage."],
    ["Split AC Repair", "Cooling faults, PCB / inverter problems, water leakage and noise."],
    ["Deep Freezer Repair", "Freezing problems, compressor, gas, thermostat and lid seals."],
    ["Floor Standing AC Repair", "Cooling, blower, fan motor, gas and control-board faults."],
    ["Water Dispenser Repair", "Hot / cold not working, tap leakage and cooling system repair."],
    ["Water Cooler Repair", "Not cooling, tank leakage, compressor and cooling-coil repair."],
    ["AC Gas Charging", "Leak check and gas refilling for split and floor-standing ACs."],
    ["AC Service & Cleaning", "Indoor / outdoor unit cleaning and full health check."],
    ["AC Installation & Uninstallation", "Fitting, removal and shifting of split and floor-standing ACs."],
    ["Home Service Visit", "Our technician comes to your home or shop in Faisalabad."]
].map(([serviceType, description]) => ({ serviceType, servicePayment: 0, description, isActive: true }));
