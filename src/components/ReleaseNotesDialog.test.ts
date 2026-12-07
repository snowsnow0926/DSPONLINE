import { describe, expect, it } from "vitest";
import { CURRENT_RELEASE_NOTES, RELEASE_NOTES_HISTORY, getReleaseNotesPage, getReleaseNotesPageCount, getReleaseNotesPageForRelease } from "./ReleaseNotesDialog";
import { getCurrentReleaseNotes, getReleaseNotes1039, getReleaseNotes1041, getReleaseNotes1042, getReleaseNotes1043, getReleaseNotes1044, getReleaseNotes1046, getReleaseNotes114, getReleaseNotes115, getReleaseNotes116, getReleaseNotes117, getReleaseNotes118, getReleaseNotes119, getReleaseNotes120, getReleaseNotes121, getReleaseNotes122, getReleaseNotes123, getReleaseNotes124, getReleaseNotes125, getReleaseNotes126, getReleaseNotesUiCopy } from "../i18n/releaseNotes";
import { getCurrentReleaseNotes as getEagerCurrentReleaseNotes } from "../i18n/currentReleaseNotes";
import { getReleaseNotes129 } from "../i18n/releaseNotes129";
import { getReleaseNotes130 } from "../i18n/releaseNotes130";
import { getReleaseNotes131 } from "../i18n/releaseNotes131";
import { getReleaseNotes132 } from "../i18n/releaseNotes132";
import { getReleaseNotes133 } from "../i18n/releaseNotes133";
import { getReleaseNotes134 } from "../i18n/releaseNotes134";
import { getReleaseNotes135 } from "../i18n/releaseNotes135";
import { getReleaseNotes136 } from "../i18n/releaseNotes136";
import { getReleaseNotes137 } from "../i18n/releaseNotes137";
import { getReleaseNotes138 } from "../i18n/releaseNotes138";
import { getReleaseNotes139 } from "../i18n/releaseNotes139";
import { getReleaseNotes1310 } from "../i18n/releaseNotes1310";
import { getReleaseNotes1313 } from "../i18n/releaseNotes1313";
import { getReleaseNotes1314 } from "../i18n/releaseNotes1314";
import { getReleaseNotes1315 } from "../i18n/releaseNotes1315";
import { getReleaseNotes1316 } from "../i18n/releaseNotes1316";

describe("release notes history", () => {
  it("keeps the newest release first and exposes bounded pages", () => {
    expect(RELEASE_NOTES_HISTORY[0].id).toBe(CURRENT_RELEASE_NOTES.id);
    expect(RELEASE_NOTES_HISTORY.filter((entry) => entry.version.startsWith("1.0."))
      .map((entry) => Number(entry.version.split(".")[2]))).toEqual(Array.from({ length: 47 }, (_, index) => 46 - index));
    expect(getReleaseNotesPage(0)).toHaveLength(3);
    expect(getReleaseNotesPage(1)).toHaveLength(3);
    expect(getReleaseNotesPage(99)).toEqual([]);
  });

  it("supports a small fixed page size without rendering the complete history", () => {
    expect(getReleaseNotesPage(0, 3).map((entry) => entry.version)).toEqual(["1.3.19", "1.3.18", "1.3.17"]);
    expect(getReleaseNotesPage(19, 2).map((entry) => entry.version)).toEqual(["1.0.43", "1.0.42"]);
    expect(getReleaseNotesPage(20, 2).map((entry) => entry.version)).toEqual(["1.0.41", "1.0.40"]);
    expect(getReleaseNotesPage(21, 2).map((entry) => entry.version)).toEqual(["1.0.39", "1.0.38"]);
    expect(getReleaseNotesPage(22, 2).map((entry) => entry.version)).toEqual(["1.0.37", "1.0.36"]);
    expect(getReleaseNotesPage(23, 2).map((entry) => entry.version)).toEqual(["1.0.35", "1.0.34"]);
  });

  it("maps direct page jumps and historical details to the same page", () => {
    expect(getReleaseNotesPageCount()).toBe(28);
    expect(getReleaseNotesPageForRelease("2026-08-14-v1.0.43")).toBe(12);
    expect(getReleaseNotesPageForRelease("2026-08-14-v1.0.42")).toBe(13);
    expect(getReleaseNotesPageForRelease("2026-08-13-v1.0.41")).toBe(13);
    expect(getReleaseNotesPageForRelease("2026-08-13-v1.0.40")).toBe(13);
    expect(getReleaseNotesPageForRelease("2026-08-11-v1.0.39")).toBe(14);
    expect(getReleaseNotesPageForRelease("2026-08-11-v1.0.38")).toBe(14);
    expect(getReleaseNotesPageForRelease("2026-08-10-v1.0.37")).toBe(14);
    expect(getReleaseNotesPageForRelease("2026-08-10-v1.0.36")).toBe(15);
    expect(getReleaseNotesPageForRelease("2026-08-09-v1.0.35")).toBe(15);
    expect(getReleaseNotesPageForRelease("2026-08-07-v1.0.33")).toBe(16);
    expect(getReleaseNotesPageForRelease("2026-08-07-v1.0.32")).toBe(16);
    expect(getReleaseNotesPageForRelease("2026-08-06-v1.0.31")).toBe(16);
    expect(getReleaseNotesPageForRelease("2026-08-03-v1.0.24")).toBe(19);
    expect(getReleaseNotesPageForRelease("missing-release")).toBeNull();
  });

  it("serves the current release from stable locale keys", () => {
    const chinese = getCurrentReleaseNotes("zh-CN");
    const english = getCurrentReleaseNotes("en");
    expect(chinese).toMatchObject({ id: CURRENT_RELEASE_NOTES.id, version: "1.3.19" });
    expect(english).toMatchObject({ id: CURRENT_RELEASE_NOTES.id, version: "1.3.19" });
    expect(chinese.items).toHaveLength(2);
    expect(chinese.items.map((item) => item.id)).toEqual(expect.arrayContaining([
      "v1319-save-lease",
      "v1319-save-entry",
    ]));
    expect(english.items.map((item) => item.id)).toEqual(chinese.items.map((item) => item.id));
    expect(getEagerCurrentReleaseNotes("zh-CN").items.map((item) => item.id)).toEqual(chinese.items.map((item) => item.id));
    expect(english.items[0].description).toContain("local write lease is missing or outdated");
    expect(RELEASE_NOTES_HISTORY.filter((entry) => entry.version === "1.3.18")).toHaveLength(1);
    expect(RELEASE_NOTES_HISTORY.filter((entry) => entry.version === "1.3.17")).toHaveLength(1);
    expect(getReleaseNotes1316("en")).toMatchObject({ id: "2026-11-19-v1.3.16", version: "1.3.16" });
    expect(getReleaseNotes1316("zh-CN").items).toHaveLength(3);
    expect(RELEASE_NOTES_HISTORY.filter((entry) => entry.version === "1.3.16")).toHaveLength(1);
    expect(getReleaseNotes1315("en")).toMatchObject({ id: "2026-11-14-v1.3.15", version: "1.3.15" });
    expect(RELEASE_NOTES_HISTORY.filter((entry) => entry.version === "1.3.15")).toHaveLength(1);
    expect(getReleaseNotes1314("en")).toMatchObject({ id: "2026-11-14-v1.3.14", version: "1.3.14" });
    expect(getReleaseNotes1314("zh-CN").items).toHaveLength(3);
    expect(RELEASE_NOTES_HISTORY.filter((entry) => entry.version === "1.3.14")).toHaveLength(1);
    expect(getReleaseNotes1313("en")).toMatchObject({ id: "2026-11-13-v1.3.13", version: "1.3.13" });
    expect(getReleaseNotes1313("zh-CN").items).toHaveLength(3);
    expect(getReleaseNotes1310("en")).toMatchObject({ id: "2026-11-07-v1.3.10", version: "1.3.10" });
    expect(getReleaseNotes1310("zh-CN").items).toHaveLength(3);
    expect(getReleaseNotes139("en")).toMatchObject({ id: "2026-11-07-v1.3.9", version: "1.3.9" });
    expect(getReleaseNotes139("zh-CN").items).toHaveLength(7);
    expect(RELEASE_NOTES_HISTORY.filter((entry) => entry.version === "1.3.9")).toHaveLength(1);
    expect(getReleaseNotes138("en")).toMatchObject({ id: "2026-11-05-v1.3.8", version: "1.3.8" });
    expect(getReleaseNotes138("zh-CN").items).toHaveLength(7);
    expect(RELEASE_NOTES_HISTORY.filter((entry) => entry.version === "1.3.8")).toHaveLength(1);
    expect(getReleaseNotes137("en")).toMatchObject({ id: "2026-11-04-v1.3.7", version: "1.3.7" });
    expect(getReleaseNotes137("zh-CN").items).toHaveLength(5);
    expect(RELEASE_NOTES_HISTORY.filter((entry) => entry.version === "1.3.7")).toHaveLength(1);
    expect(getReleaseNotes136("en")).toMatchObject({ id: "2026-11-04-v1.3.6", version: "1.3.6" });
    expect(getReleaseNotes136("zh-CN").items).toHaveLength(5);
    expect(RELEASE_NOTES_HISTORY.filter((entry) => entry.version === "1.3.6")).toHaveLength(1);
    expect(getReleaseNotes135("en")).toMatchObject({ id: "2026-10-29-v1.3.5", version: "1.3.5" });
    expect(getReleaseNotes135("zh-CN").items).toHaveLength(5);
    expect(RELEASE_NOTES_HISTORY.filter((entry) => entry.version === "1.3.5")).toHaveLength(1);
    expect(getReleaseNotes134("en")).toMatchObject({ id: "2026-10-28-v1.3.4", version: "1.3.4" });
    expect(getReleaseNotes134("zh-CN").items).toHaveLength(5);
    expect(RELEASE_NOTES_HISTORY.filter((entry) => entry.version === "1.3.4")).toHaveLength(1);
    expect(getReleaseNotes133("en")).toMatchObject({ id: "2026-10-27-v1.3.3", version: "1.3.3" });
    expect(getReleaseNotes133("zh-CN").items).toHaveLength(5);
    expect(getReleaseNotes132("en")).toMatchObject({ id: "2026-10-27-v1.3.2", version: "1.3.2" });
    expect(getReleaseNotes132("zh-CN").items).toHaveLength(5);
    expect(getReleaseNotes131("en")).toMatchObject({ id: "2026-10-26-v1.3.1", version: "1.3.1" });
    expect(getReleaseNotes131("zh-CN").items).toHaveLength(5);
    expect(getReleaseNotes130("en")).toMatchObject({ id: "2026-09-22-v1.3.0", version: "1.3.0" });
    expect(getReleaseNotes130("zh-CN").items).toHaveLength(5);
    expect(getReleaseNotes129("en")).toMatchObject({ id: "2026-09-10-v1.2.9", version: "1.2.9" });
    expect(getReleaseNotes129("zh-CN").items).toHaveLength(5);
    expect(getReleaseNotes126("en")).toMatchObject({ id: "2026-08-31-v1.2.6", version: "1.2.6" });
    expect(getReleaseNotes125("en")).toMatchObject({ id: "2026-08-30-v1.2.5", version: "1.2.5" });
    expect(getReleaseNotes124("en")).toMatchObject({ id: "2026-08-28-v1.2.4", version: "1.2.4" });
    expect(getReleaseNotes123("en")).toMatchObject({ id: "2026-08-28-v1.2.3", version: "1.2.3" });
    expect(getReleaseNotes122("en")).toMatchObject({ id: "2026-08-27-v1.2.2", version: "1.2.2" });
    expect(getReleaseNotes121("en")).toMatchObject({ id: "2026-08-27-v1.2.1", version: "1.2.1" });
    expect(getReleaseNotes120("en")).toMatchObject({ id: "2026-08-27-v1.2.0", version: "1.2.0" });
    expect(getReleaseNotes119("en")).toMatchObject({ id: "2026-08-26-v1.1.9", version: "1.1.9" });
    expect(getReleaseNotes118("en")).toMatchObject({ id: "2026-08-25-v1.1.8", version: "1.1.8" });
    expect(getReleaseNotes117("en")).toMatchObject({ id: "2026-08-24-v1.1.7", version: "1.1.7" });
    expect(getReleaseNotes116("en")).toMatchObject({ id: "2026-08-24-v1.1.6", version: "1.1.6" });
    expect(getReleaseNotes115("en")).toMatchObject({ id: "2026-08-24-v1.1.5", version: "1.1.5" });
    expect(getReleaseNotes114("en")).toMatchObject({ id: "2026-08-23-v1.1.4", version: "1.1.4" });
    expect(getReleaseNotes1046("en")).toMatchObject({ id: "2026-08-17-v1.0.46", version: "1.0.46" });
    expect(getReleaseNotes1044("en")).toMatchObject({ id: "2026-08-15-v1.0.44", version: "1.0.44" });
    expect(getReleaseNotes1043("en")).toMatchObject({ id: "2026-08-14-v1.0.43", version: "1.0.43" });
    expect(getReleaseNotes1042("en")).toMatchObject({ id: "2026-08-14-v1.0.42", version: "1.0.42" });
    expect(getReleaseNotes1041("en")).toMatchObject({ id: "2026-08-13-v1.0.41", version: "1.0.41" });
    expect(getReleaseNotes1039("en")).toMatchObject({ id: "2026-08-11-v1.0.39", version: "1.0.39" });
    expect(getReleaseNotesUiCopy("en").page(1, 15)).toBe("Page 1 of 15");
    expect(getReleaseNotesUiCopy("zh-CN").acknowledge).toBe("我知道了");
  });

  it("keeps the recent release records complete instead of one-line placeholders", () => {
    for (const version of ["1.0.30", "1.0.29", "1.0.28", "1.0.27", "1.0.26", "1.0.25", "1.0.24"]) {
      expect(RELEASE_NOTES_HISTORY.find((entry) => entry.version === version)?.items.length).toBeGreaterThan(1);
    }
  });
});
