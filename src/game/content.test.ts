import { describe, expect, it } from "vitest";
import { CONSTRUCTION, CONSTRUCTION_CATEGORY_LABELS, RECIPES, TECHNOLOGIES, getBuilding, getConstructionCatalogIds, isConstructionDeployable, isConstructionInCategory, validateContentCatalog, type ConstructionCategory } from "./content";
import { createInitialState } from "./engine";
import { getRecipeRates } from "./recipeGraph";

describe("content catalog", () => {
  it("assigns every deployable construction entry to exactly one functional category", () => {
    const categories = Object.keys(CONSTRUCTION_CATEGORY_LABELS) as ConstructionCategory[];
    for (const id of getConstructionCatalogIds().filter(isConstructionDeployable)) {
      expect(categories.filter((category) => isConstructionInCategory(id, category)), id).toHaveLength(1);
    }
    expect(isConstructionInCategory("orbital_collector", "extraction")).toBe(true);
    expect(isConstructionInCategory("storage_tank", "storage")).toBe(true);
    expect(isConstructionInCategory("matrix_lab", "research")).toBe(true);
    expect(isConstructionInCategory("vertical_launching_silo", "dyson")).toBe(true);
  });

  it("keeps every non-black-fog content reference internally valid", () => {
    const audit = validateContentCatalog();
    expect(audit.valid).toBe(true);
    expect(audit.issues.filter((issue) => issue.severity === "error")).toEqual([]);
  });

  it("exposes normalized per-minute recipe demand and output rates", () => {
    const recipe = RECIPES.processor;
    const rates = getRecipeRates(recipe, getBuilding(recipe.buildingId).speed);
    expect(rates.cyclesPerMinute).toBe(15);
    expect(rates.inputPerMinute).toMatchObject({ circuit_board: 30, microcrystalline_component: 30 });
    expect(rates.outputPerMinute.processor).toBe(15);
  });

  it("keeps both warper recipes and exposes the green-matrix compact output", () => {
    expect(RECIPES.space_warper).toMatchObject({ inputs: [{ itemId: "graviton_lens", amount: 1 }], outputs: [{ itemId: "space_warper", amount: 1 }] });
    expect(RECIPES.space_warper_from_gravity_matrix).toMatchObject({
      requiredTechId: "space_warp",
      recursivePriority: 100,
      inputs: [{ itemId: "gravity_matrix", amount: 1 }],
      outputs: [{ itemId: "space_warper", amount: 8 }],
    });
  });

  it("starts with smelting and basic assembly unlocked without placeholder technologies", () => {
    expect("automatic_metallurgy" in TECHNOLOGIES).toBe(false);
    expect("basic_assembling" in TECHNOLOGIES).toBe(false);
    expect(CONSTRUCTION.find((entry) => entry.buildingId === "arc_smelter")?.requiredTechId).toBeUndefined();
    expect(CONSTRUCTION.find((entry) => entry.buildingId === "assembling_machine_mk1")?.requiredTechId).toBeUndefined();
    const state = createInitialState();
    expect(state.construction.arc_smelter).toBe(3);
    expect(state.construction.assembling_machine_mk1).toBe(3);
  });
});
