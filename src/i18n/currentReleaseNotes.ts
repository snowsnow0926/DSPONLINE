import type { AppLocale } from "./locale";

export const CURRENT_RELEASE_ID = "2026-12-07-v1.3.19";

/** Keep the menu summary small; historical notes stay behind the dialog. */
export function getCurrentReleaseNotes(locale: AppLocale) {
  const en = locale === "en";
  return {
    id: CURRENT_RELEASE_ID,
    date: en ? "December 7, 2026" : "2026年12月7日",
    version: "1.3.19",
    title: en ? "Save Loading and Recovery Fix" : "存档载入与恢复修复",
    summary: en ? "Fixes a local save error that could stop you from entering the factory after continuing a game or downloading a cloud save." : "修复继续游戏或下载云存档后，本地保存报错导致无法进入工厂的问题。",
    items: [
      { id: "v1319-save-lease", title: en ? "Recover missing or outdated local write permissions" : "自动恢复本地写入权限",
        description: en ? "If the local write lease is missing or outdated, the game rebuilds it from the revisions already saved on the device." : "本地写入租约缺失或落后时，游戏会依据设备上已有的存档修订记录重建租约。" },
      { id: "v1319-save-entry", title: en ? "Open and save your factory again" : "继续游戏与云档载入",
        description: en ? "Continue from a local save or use Download and Enter as usual. Save integrity checks and backup protection still apply." : "通过「继续游戏」或「下载并进入」打开工厂后，即可继续保存。保存时仍会检查存档完整性并保留备份。" },
    ],
  } as const;
}
