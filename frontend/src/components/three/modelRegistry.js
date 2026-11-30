// Light-weight metadata for the six 3D appliances. Kept apart from Appliance3D.jsx on purpose: importing this file
// does NOT pull the Three.js bundle, so ordinary pages stay small and the 3D code loads only when it is needed.
import { Refrigerator, Wind, Snowflake, Fan, Droplets, ThermometerSnowflake } from "lucide-react";

export const MODELS = {
  fridge: { icon: Refrigerator },
  "split-ac": { icon: Wind },
  "deep-freezer": { icon: Snowflake },
  "floor-ac": { icon: Fan },
  dispenser: { icon: Droplets },
  "water-cooler": { icon: ThermometerSnowflake }
};
