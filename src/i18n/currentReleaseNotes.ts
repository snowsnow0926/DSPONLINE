import type { AppLocale } from "./locale";

export const CURRENT_RELEASE_ID = "2026-12-07-v1.3.18";

/** Keep the menu summary small; historical notes stay behind the dialog. */
export function getCurrentReleaseNotes(locale: AppLocale) {
  const en = locale === "en";
  return {
    id: CURRENT_RELEASE_ID,
    date: en ? "December 7, 2026" : "2026年12月7日",
    version: "1.3.18",
    title: en ? "Belt Connections and Energy Settlement" : "传送带连线与储能结算修复",
    summary: en ? "Fixes a crash when starting a belt connection and corrects how Time Warp accounts for energy exchangers." : "修复点传送带端口后可能崩溃的问题，纠正时间扭曲对能量枢纽充放电的判断。",
    items: [
      { id: "v1318-belt-preview", title: en ? "Port clicks open a preview safely" : "首点安全打开连线预览",
        description: en ? "The first click opens a preview. Confirm the target to build the belt or increase its parallel lane count." : "首点只开启连线预览。确认目标后才建立线路或增加并联数量，避免误连附近的设备和重复选中报错。" },
      { id: "v1318-storage-dispatch", title: en ? "Time Warp distinguishes charging and discharging" : "时间扭曲区分充电与放电",
        description: en ? "Charging an accumulator keeps productive idle settlement running. Small factories can use bounded exact settlement while drawing finite stored power." : "给蓄电器充电时，守恒纯挂机可继续结算产出。小工厂实际使用有限储能时，可用有界精确结算覆盖供电变化。" },
    ],
  } as const;
}
