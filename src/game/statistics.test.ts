import { describe, expect, it } from "vitest";
import { advanceSimulation, createInitialState, installMiner, installSprayCoater, placeBuilding, setActivePlanet, setEntityRecipe, setFuelItem, setProliferatorConfiguration } from "./engine";
import { calculateFactoryStatistics } from "./statistics";

describe("factory statistics", () => {
  it("records each X-ray cracking material against the actual 50-second production run", () => {
    let state = createInitialState();
    state.research.completedTechIds.push("xray_cracking");
    state.endgame.infiniteResearch.matrix_compression.level = 93;
    state.construction.wind_turbine = 10;
    state.construction.oil_refinery = 1;
    state = placeBuilding(state, "wind_turbine", { x: 0, y: 0 }, 10);
    state = placeBuilding(state, "oil_refinery", { x: 420, y: 0 });
    const id = state.entities.find((entity) => entity.buildingId === "oil_refinery")!.id;
    state = setEntityRecipe(state, id, "xray_cracking");
    state.entities.find((entity) => entity.id === id)!.inputs = { refined_oil: 200, hydrogen: 150 };
    const result = advanceSimulation(state, 50);
    const refinery = result.entities.find((entity) => entity.id === id)!;
    expect(refinery.outputs).toMatchObject({ energetic_graphite: 59, hydrogen: 177 });
    expect(refinery.inputs).toMatchObject({ refined_oil: 82, hydrogen: 91 });
    expect(refinery.productionRate).toBe(283.2);
    const bucket = result.productionHistory.at(-1)!;
    expect(bucket.sampleDurationSeconds).toBe(50);
    expect(bucket.productionPerMinute).toMatchObject({ energetic_graphite: 70.8, hydrogen: 212.4 });
    expect(bucket.consumptionPerMinute).toMatchObject({ refined_oil: 141.6, hydrogen: 70.8 });
    expect(bucket.planetProductionPerMinute?.home).toMatchObject({ energetic_graphite: 70.8, hydrogen: 212.4 });
    expect(bucket.planetConsumptionPerMinute?.home).toMatchObject({ refined_oil: 141.6, hydrogen: 70.8 });
  });

  it("derives recipe production, consumption, inventory and power demand", () => {
    let state = createInitialState();
    state.tray.iron_ore = 0;
    state.planetTrays.home.iron_ore = 0;
    state = placeBuilding(state, "wind_turbine", { x: 0, y: 0 }, 2);
    state = placeBuilding(state, "arc_smelter", { x: 300, y: 0 });
    const smelter = state.entities.find((entity) => entity.buildingId === "arc_smelter")!;
    smelter.inputs.iron_ore = 100;
    state = advanceSimulation(state, 0.5);

    const statistics = calculateFactoryStatistics(state);
    const ore = statistics.items.find((item) => item.itemId === "iron_ore")!;
    const ingot = statistics.items.find((item) => item.itemId === "iron_ingot")!;
    expect(ore.consumptionPerMinute).toBe(60);
    expect(ore.inventory).toBe(100);
    expect(ingot.productionPerMinute).toBe(60);
    expect(ingot.netPerMinute).toBe(60);
    expect(statistics.powerConsumers[0]).toMatchObject({ equipmentName: "电弧熔炉", activeDemandKw: 360, ratedDemandKw: 360 });
  });

  it("reports missing inputs and blocked producers as bottlenecks", () => {
    let state = createInitialState();
    state = placeBuilding(state, "arc_smelter", { x: 0, y: 0 });
    const smelter = state.entities.find((entity) => entity.buildingId === "arc_smelter")!;
    let statistics = calculateFactoryStatistics(state);
    expect(statistics.issues[0]).toMatchObject({ equipmentName: "电弧熔炉", status: { code: "missing-input", label: "缺少铁矿石" } });

    smelter.outputs.iron_ingot = 120;
    statistics = calculateFactoryStatistics(state);
    expect(statistics.issues[0].status.code).toBe("output-blocked");
    expect(statistics.items.find((item) => item.itemId === "iron_ingot")?.blockedProducerCount).toBe(1);
  });

  it("converts real thermal output into fuel consumption rate", () => {
    let state = createInitialState();
    state.construction.thermal_power_plant = 1;
    state = placeBuilding(state, "thermal_power_plant", { x: 0, y: 0 });
    const plant = state.entities.find((entity) => entity.buildingId === "thermal_power_plant")!;
    state = setFuelItem(state, plant.id, "coal");
    state.entities.find((entity) => entity.id === plant.id)!.inputs.coal = 2;
    state = installMiner(state, "vein_iron");
    state = advanceSimulation(state, 0.2);

    const statistics = calculateFactoryStatistics(state);
    const coal = statistics.items.find((item) => item.itemId === "coal")!;
    expect(state.metrics.thermalGenerationKw).toBe(420);
    expect(coal.consumptionPerMinute).toBeCloseTo(11.67, 2);
    expect(coal.consumerCount).toBe(1);
  });

  it("includes proliferator output, consumption and power multipliers", () => {
    let state = createInitialState();
    state.research.completedTechIds.push("proliferator_1");
    state.construction.spray_coater = 1;
    state = placeBuilding(state, "wind_turbine", { x: 0, y: 0 }, 2);
    state = placeBuilding(state, "assembling_machine_mk1", { x: 240, y: 0 });
    const assemblerId = state.entities.find((entity) => entity.buildingId === "assembling_machine_mk1")!.id;
    state = installSprayCoater(state, assemblerId);
    state = setProliferatorConfiguration(state, assemblerId, 1, "extra");
    const assembler = state.entities.find((entity) => entity.id === assemblerId)!;
    assembler.inputs.iron_ingot = 20;
    assembler.inputs.proliferator_mk1 = 2;
    state = advanceSimulation(state, 1);

    const statistics = calculateFactoryStatistics(state);
    expect(statistics.items.find((item) => item.itemId === "gear")).toMatchObject({ productionPerMinute: 50.63 });
    expect(statistics.items.find((item) => item.itemId === "iron_ingot")).toMatchObject({ consumptionPerMinute: 45 });
    expect(statistics.items.find((item) => item.itemId === "proliferator_mk1")).toMatchObject({ consumptionPerMinute: 3.75 });
    expect(statistics.powerConsumers.find((consumer) => consumer.entityId === assemblerId)).toMatchObject({ ratedDemandKw: 351 });
  });

  it("attributes the lava-planet smelting bonus in both real 60-second output and statistics", () => {
    let state = createInitialState();
    state.exploration.colonizedPlanetIds.push("ashen");
    state = setActivePlanet(state, "ashen");
    state.endgame.infiniteResearch.matrix_compression = { level: 16, progress: "0" };
    state.construction.wind_turbine = 1_000;
    state.construction.plane_smelter = 48;
    state = placeBuilding(state, "wind_turbine", { x: 0, y: -200 }, 1_000);
    state = placeBuilding(state, "plane_smelter", { x: 300, y: 0 }, 48);
    const smelter = state.entities.find((entity) => entity.buildingId === "plane_smelter")!;
    smelter.recipeId = "glass";
    smelter.sprayCoaterInstalled = true;
    smelter.proliferatorTier = 3;
    smelter.proliferatorMode = "speed";
    smelter.inputs = { stone: 100_000, proliferator_mk3: 1_000 };

    state = advanceSimulation(state, 60);
    const result = state.entities.find((entity) => entity.id === smelter.id)!;
    const statistics = calculateFactoryStatistics(state);
    const glass = statistics.items.find((item) => item.itemId === "glass")!;
    expect(48 * 2 * 1.64 * 2 / 2 * 60).toBeCloseTo(9_446.4, 5);
    expect(result.outputs.glass).toBe(10_579);
    expect(result.productionRate).toBeCloseTo(10_580, 0);
    expect(glass.productionPerMinute).toBeCloseTo(result.productionRate, 2);
    expect(result.productionRate / 9_446.4).toBeCloseTo(1.12, 3);
  });

  it("filters production, consumption and inventory by planet without changing the all-planet total", () => {
    let state = createInitialState();
    state.exploration.colonizedPlanetIds.push("ashen");
    state.construction.arc_smelter = 2;
    state.tray.iron_ore = 0;
    state.planetTrays.home.iron_ore = 0;
    state.planetTrays.ashen.iron_ore = 0;
    state = placeBuilding(state, "arc_smelter", { x: 0, y: 0 });
    const homeSmelter = state.entities.find((entity) => entity.buildingId === "arc_smelter")!;
    homeSmelter.recipeId = "iron_ingot";
    homeSmelter.inputs.iron_ore = 100;
    state = setActivePlanet(state, "ashen");
    state = placeBuilding(state, "arc_smelter", { x: 300, y: 0 });
    const ashenSmelter = state.entities.filter((entity) => entity.buildingId === "arc_smelter").at(-1)!;
    ashenSmelter.recipeId = "iron_ingot";
    ashenSmelter.inputs.iron_ore = 200;
    const all = calculateFactoryStatistics(state);
    const home = calculateFactoryStatistics(state, "home");
    const ashen = calculateFactoryStatistics(state, "ashen");
    const allIngot = all.items.find((item) => item.itemId === "iron_ingot")!;
    const homeIngot = home.items.find((item) => item.itemId === "iron_ingot")!;
    const ashenIngot = ashen.items.find((item) => item.itemId === "iron_ingot")!;
    expect(homeIngot.productionPerMinute + ashenIngot.productionPerMinute).toBeCloseTo(allIngot.productionPerMinute);
    expect(home.items.find((item) => item.itemId === "iron_ore")?.inventory).toBe(100);
    expect(ashen.items.find((item) => item.itemId === "iron_ore")?.inventory).toBe(200);
  });
});
