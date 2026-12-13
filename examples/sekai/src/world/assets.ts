// Every downloaded asset this video uses (assets/manifest.json lists where they come from; npm run assets
// fetches them; assets/credits.json has the licences). Names on the left are what the world code asks for.
import type { AssetList } from "../kit";

const COM = "kenney/city-kit-commercial/", ROAD = "kenney/city-kit-roads/", CAR = "kenney/car-kit/", FUR = "kenney/furniture-kit/", NAT = "kenney/nature-kit/";
// downtown: Kenney City Kit (Commercial), CC0: skyscrapers for the skyline, low-rise shops along the street
export const SKYSCRAPERS = ["building-skyscraper-a", "building-skyscraper-b", "building-skyscraper-c", "building-skyscraper-d", "building-skyscraper-e"];
export const SHOPS = ["building-a", "building-b", "building-c", "building-d", "building-e", "building-f", "building-g", "building-h", "building-i", "building-j", "building-k", "building-l", "building-m", "building-n"];
export const FAR = ["low-detail-building-a", "low-detail-building-b", "low-detail-building-c", "low-detail-building-d", "low-detail-building-e", "low-detail-building-f", "low-detail-building-g", "low-detail-building-h", "low-detail-building-wide-a", "low-detail-building-wide-b"];
export const CARS = ["sedan", "taxi", "suv", "hatchback-sports", "van", "police", "sedan-sports", "suv-luxury", "delivery", "truck"];
const roads = ["road-straight", "road-crossroad", "road-crossing", "road-intersection", "light-square", "light-curved", "traffic-light", "construction-cone", "dumpster", "sign-highway"];
const furniture = ["table", "tableRound", "chair", "chairCushion", "laptop", "pottedPlant", "plantSmall1", "bench"];

export const ASSETS: AssetList = {
  models: {
    ...Object.fromEntries([...SKYSCRAPERS, ...SHOPS, ...FAR].map((h) => [h, `${COM}${h}.glb`])),
    parasol: `${COM}detail-parasol-a.glb`, parasolB: `${COM}detail-parasol-b.glb`, awning: `${COM}detail-awning-wide.glb`,
    ...Object.fromEntries(CARS.map((c) => [c, `${CAR}${c}.glb`])),
    ...Object.fromEntries(roads.map((r) => [r, `${ROAD}${r}.glb`])),
    ...Object.fromEntries(furniture.map((f) => [f, `${FUR}${f}.glb`])),
    treeSmall: "kenney/city-kit-suburban/tree-small.glb", treeLarge: "kenney/city-kit-suburban/tree-large.glb", planter: "kenney/city-kit-suburban/planter.glb",
    bush: `${NAT}plant_bushLarge.glb`,
    dog: "polypizza/shiba.glb", bird: "polypizza/bird.glb",
  },
  skies: { day: "hdri/day.hdr", golden: "hdri/golden.hdr", storm: "hdri/storm.hdr", night: "hdri/night.hdr" },
  pbr: { asphalt: "textures/asphalt", grass: "textures/grass", concrete: "textures/concrete", planks: "textures/planks", fabric: "textures/fabric" },
};
export const HOUSES = SHOPS; // (the debug labs still ask for HOUSES)
